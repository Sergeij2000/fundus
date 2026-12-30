//@@ ask.js – changes that do not wait for the server (1.3.6.41)
/*
 * A CHANGE SHOWS AT ONCE – THE ONE DOOR (Jo: "changing the rules and levels takes very long, because after every entry the server's answer is waited for …
 * a rule for all changes in the filing not to wait for the server as far as possible, 'only one door'"). What the reader does is done on the page; the server
 * is told behind his back, one change after the other.
 *
 *   const door = FundusNow({ done(error), turn })
 *     done(error)  all changes are answered; error: the first that was refused, or null – then the page is to be brought back to what the server has
 *     turn(run)    a queue shared with others (the administrator's templates), else the door has its own
 *   door.change({ now, send, got }) → Promise(ok)
 *     now()    does it on the page, before this returns
 *     send()   tells the server → Promise(answer); called when its turn comes
 *     got(answer)
 *   door.waiting   how many are not answered
 *   door.later()   a number for something new, until the server gives it its own: door.is(later, own); door.own(id) → the server's, or id itself
 *
 * RULES
 *  1. Every change to the filing goes through here. No field, button or list is locked or greyed while the server saves; the next change is made at once.
 *  2. The server is asked to SAVE ONLY ("quick"): it does not count. What has to be counted is asked for once, when nobody has changed anything for a moment;
 *     until then the old numbers stand there, pale.
 *  3. One after the other, in the order they were made: two at once would undo each other.
 *  4. Refused, or the connection gone: said, and the page shows again what the server has. Nothing pretends to be kept that is not.
 *  5. Leaving the page: what still waits is sent off at once.
 *  6. Waiting is right only where the answer IS the next step (which papers went along, a whole filing imported or reset) or a form that may be refused.
 * Test: tests/ui/nowait.js
 */
(function () {
	'use strict';
	if (window.FundusNow) {
		return;
	}
	window.FundusNow = function (o) {
		const own = new Map();
		let next = 9e12;
		const jobs = [];
		let busy = false;
		let waiting = 0;
		let wrong = null;
		const work = async (j) => {
			let ok = true;
			try {
				const r = await (j.sent || j.send());
				if (j.got) {
					j.got(r);
				}
			} catch (e) {
				ok = false;
				wrong = wrong || e;
			}
			if (!--waiting) {
				const w = wrong;
				wrong = null;
				o.done(w);
			}
			j.end(ok);
		};
		const go = async () => {
			if (busy) {
				return;
			}
			busy = true;
			while (jobs.length) {
				await work(jobs.shift());
			}
			busy = false;
		};
		window.addEventListener('pagehide', () => {   // rule 5
			jobs.filter((j) => !j.sent).forEach((j) => {
				j.sent = j.send();
				j.sent.catch(() => {});
			});
		});
		return {
			change(j) {
				waiting++;
				const p = new Promise((end) => { j.end = end; });
				if (j.now) {
					j.now();
				}
				if (o.turn) {
					o.turn(() => work(j));
				} else {
					jobs.push(j);
					go();
				}
				return p;
			},
			get waiting() { return waiting; },
			later: () => ++next,
			is: (later, id) => own.set(later, id),
			own: (id) => (own.has(id) ? own.get(id) : id),
		};
	};
})();
