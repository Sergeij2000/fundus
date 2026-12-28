<?php
/**
 * Database writes in a loop that each end with a commit of their own (1.3.5.8).
 *
 *   php tools/commit_check.php          exit code 1 when there is one that nobody has looked at
 *   php tools/commit_check.php --all    lists the ones looked at too
 *
 * Why: a write outside a transaction is a commit, a commit waits for the disk. On a fast disk that is nothing, on Jo's server up to
 * a second – the same mistake was made and repaired at one place after another (word lists, sequence terms, folder tree), because
 * nothing looked for it. Now there is one door, OneCommit, and this looks for everything past it:
 *   – beginTransaction(), commit(), rollBack() anywhere else;
 *   – a write inside a loop, also through methods of this or another class of Fundus, that is not inside OneCommit::run(). A step of
 *     a long job is one commit on purpose; the line of the write or of the loop then says so and how many there are:
 *         // commits: <the reason, e.g. "one per step of 500 entries">
 *   – a method whose name ends in "InOne" (it relies on being inside of run()) called from outside of it.
 */
$root = dirname(__DIR__);
$all = in_array('--all', $argv, true);
const WRITES = ['executeStatement', 'insertIgnoreConflict', 'setAppValue', 'deleteAppValue', 'setUserValue', 'deleteUserValue', 'setValueForUser', 'insertIfNotExist', 'executeUpdate'];

/** Methods of a file: name => [start, end, tokens]; tokens are [id, text, line]. */
function methods(string $file): array {
	$line = 1;
	$toks = [];
	foreach (token_get_all((string)file_get_contents($file)) as $t) {
		if (is_array($t)) {
			$line = $t[2];
			if (!in_array($t[0], [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT], true)) {
				$toks[] = [$t[0], $t[1], $line];
			}
			$line += substr_count($t[1], "\n");
		} else {
			$toks[] = [0, $t, $line];
		}
	}
	$out = [];
	for ($i = 0, $n = count($toks); $i < $n; $i++) {
		if ($toks[$i][0] !== T_FUNCTION || ($toks[$i + 1][0] ?? 0) !== T_STRING) {
			continue;   // closures belong to the method around them
		}
		for ($j = $i; $j < $n && $toks[$j][1] !== '{' && $toks[$j][1] !== ';'; $j++);
		if (($toks[$j][1] ?? ';') === ';') {
			continue;
		}
		for ($k = $j, $d = 0; $k < $n; $k++) {
			$d += in_array($toks[$k][1], ['{', '${', '{$'], true) ? 1 : ($toks[$k][1] === '}' ? -1 : 0);
			if ($d === 0) {
				break;
			}
		}
		$out[$toks[$i + 1][1]] = array_slice($toks, $j, $k - $j + 1);
	}
	return $out;
}

/** The loops of a method: [first, last, line of the loop]. */
function loops(array $t): array {
	$out = [];
	for ($i = 0, $n = count($t); $i < $n; $i++) {
		if (!in_array($t[$i][0], [T_FOR, T_FOREACH, T_WHILE, T_DO], true)) {
			continue;
		}
		$j = $i + 1;
		if ($t[$i][0] !== T_DO) {
			for ($d = 0; $j < $n; $j++) {
				$d += $t[$j][1] === '(' ? 1 : ($t[$j][1] === ')' ? -1 : 0);
				if ($d === 0) {
					break;
				}
			}
			$j++;
		}
		$from = $t[$i][0] === T_WHILE ? $i : $j;   // the condition of a while is done again each time, too
		$d = 0;
		for ($k = $j; $k < $n; $k++) {
			$d += in_array($t[$k][1], ['{', '${', '{$', '(', '['], true) ? 1 : (in_array($t[$k][1], ['}', ')', ']'], true) ? -1 : 0);
			if ($d === 0 && in_array($t[$k][1], [';', '}'], true)) {
				break;
			}
		}
		$out[] = [$from, $k, $t[$i][2]];
	}
	return $out;
}


/** Is this position inside the brackets of OneCommit::run(…)? */
function covered(array $t): array {
	$in = [];
	foreach ($t as $i => $x) {
		if ($x[1] !== 'OneCommit' || ($t[$i + 2][1] ?? '') !== 'run') {
			continue;
		}
		for ($d = 0, $j = $i + 3; $j < count($t); $j++) {
			$d += $t[$j][1] === '(' ? 1 : ($t[$j][1] === ')' ? -1 : 0);
			$in[$j] = true;
			if ($d === 0) {
				break;
			}
		}
	}
	return $in;
}

/** "foreach (array_chunk(…" writing one statement per part, or a loop over a list written down there: a few commits only. */
function few(array $t, int $from, int $line): bool {
	for ($i = $from; $i > 0; $i--) {
		if ($t[$i][0] === T_FOREACH && $t[$i][2] === $line) {
			return in_array($t[$i + 2][1] ?? '', ['array_chunk', '['], true);
		}
	}
	return false;
}

// whose methods a property or getter of this code leads to
const LEADS = ['store' => 'IndexStore', 'queue' => 'QueueService', 'binders' => 'BinderService', 'tree' => 'DirTree', 'indexer' => 'Indexer', 'mail' => 'MailService', 'ocr' => 'OcrService'];

$files = [];
foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root . '/lib')) as $f) {
	if (str_ends_with((string)$f, '.php') && !str_contains((string)$f, '/Migration/') && basename((string)$f) !== 'OneCommit.php') {
		$files[(string)$f] = methods((string)$f);
	}
}
ksort($files);
/** The method called at $i, as "Class::name", or ''. */
$called = function (array $t, int $i, string $class): string {
	if (($t[$i - 1][1] ?? '') !== '->' || ($t[$i + 1][1] ?? '') !== '(') {
		return '';
	}
	$b = $t[$i - 2][1] ?? '';
	if ($b === '$this') {
		return $class . '::' . $t[$i][1];
	}
	$b = $b === ')' ? ($t[$i - 4][1] ?? '') : $b;   // tree()->
	return isset(LEADS[ltrim($b, '$')]) ? LEADS[ltrim($b, '$')] . '::' . $t[$i][1] : '';
};
$isWrite = function (array $t, int $i): bool {
	$x = $t[$i][1];
	if ($x === 'OneCommit' && in_array($t[$i + 2][1] ?? '', ['run', 'rows'], true)) {
		return true;   // one commit – in a loop still one each time
	}
	return in_array($x, WRITES, true) && ($t[$i - 1][1] ?? '') === '->' && ($t[$i + 1][1] ?? '') === '(';
};
// a trait's methods count for BinderService, which uses it
$classOf = fn (string $f): string => ['BinderBranches' => 'BinderService'][basename($f, '.php')] ?? basename($f, '.php');
$writes = [];
do {
	$before = count($writes);
	foreach ($files as $f => $ms) {
		foreach ($ms as $name => $t) {
			foreach ($t as $i => $x) {
				if ($isWrite($t, $i) || isset($writes[$called($t, $i, $classOf($f))])) {
					$writes[$classOf($f) . '::' . $name] = true;
				}
			}
		}
	}
} while (count($writes) > $before);

$bad = 0;
$known = 0;
foreach ($files as $f => $ms) {
	$src = file($f);
	$at = substr($f, strlen($root) + 1);
	$why = fn (int $l): bool => (bool)preg_match('~(//|\*) .*commits: \S~', ($src[$l - 1] ?? ''));
	foreach ($ms as $name => $t) {
		$in = covered($t);
		$inOne = str_ends_with($name, 'InOne');   // by its name only ever called inside of run()
		foreach ($t as $i => $x) {
			if (in_array($x[1], ['beginTransaction', 'rollBack', 'commit'], true) && ($t[$i - 1][1] ?? '') === '->') {
				echo "  $at:$x[2]  $name(): $x[1]() – only OneCommit may do that\n";
				$bad++;
			}
			if (str_ends_with((string)$x[1], 'InOne') && ($t[$i - 1][1] ?? '') === '->' && !isset($in[$i]) && !$inOne) {
				echo "  $at:$x[2]  $name(): $x[1]() outside of OneCommit::run()\n";
				$bad++;
			}
		}
		if ($inOne) {
			continue;
		}
		$seen = [];
		foreach (array_reverse(loops($t)) as [$a, $b, $l]) {   // the inner loops first
			for ($i = $a; $i <= $b && $i < count($t); $i++) {
				if (isset($in[$i]) || !($isWrite($t, $i) || isset($writes[$called($t, $i, $classOf($f))]))) {
					continue;
				}
				if (few($t, $a, $l) || isset($seen[$i])) {
					continue;
				}
				$seen[$i] = true;
				$ok = $why($t[$i][2]) || $why($l);
				$ok ? $known++ : $bad++;
				if (!$ok || $all) {
					echo "  $at:", $t[$i][2], "  $name(): ", $t[$i][1] === 'OneCommit' ? 'OneCommit::' . $t[$i + 2][1] : $t[$i][1], "() in the loop of line $l\n";
				}
			}
		}
	}
}
echo "  $bad writes in a loop with a commit each, or past the one door; $known looked at\n";
exit($bad ? 1 : 0);
