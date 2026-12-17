// MiniMark – Rechtschreibprüfung mit Hunspell (WebAssembly). Läuft im Browser und in der Desktop-App gleich.
// MMSpell.create(wasmBytes, affBytes, dicBytes) → {spell(w), suggest(w), add(w)}
(function(g){
  function wasi(memRef){
    const dv=()=>new DataView(memRef.m.buffer), enc=new TextDecoder();
    return {
      environ_get:()=>0, environ_sizes_get:(a,b)=>{ dv().setUint32(a,0,true); dv().setUint32(b,0,true); return 0; },
      clock_time_get:(id,p,ptr)=>{ dv().setBigUint64(ptr,BigInt(Date.now())*1000000n,true); return 0; },
      fd_close:()=>0, fd_prestat_get:()=>8, fd_prestat_dir_name:()=>8, fd_seek:()=>8,
      fd_write:(fd,iov,n,nw)=>{ const d=dv(); let t=0, s=''; for(let i=0;i<n;i++){ const p=d.getUint32(iov+i*8,true), l=d.getUint32(iov+i*8+4,true); t+=l; s+=enc.decode(new Uint8Array(memRef.m.buffer,p,l)); } d.setUint32(nw,t,true); if(s.trim()) console.warn('[hunspell]',s.trim()); return 0; },
      proc_exit:c=>{ throw new Error('hunspell exit '+c); }
    };
  }
  async function create(wasm,aff,dic){
    const memRef={};
    const mod=wasm instanceof WebAssembly.Module?wasm:await WebAssembly.compile(wasm);
    const inst=await WebAssembly.instantiate(mod,{wasi_snapshot_preview1:wasi(memRef)});
    const x=inst.exports; memRef.m=x.memory; x._initialize();
    const te=new TextEncoder(), td=new TextDecoder();
    const put=b=>{ const p=x.mm_malloc(b.length+1), u=new Uint8Array(x.memory.buffer,p,b.length+1); u.set(b); u[b.length]=0; return p; };
    const str=s=>put(te.encode(s));
    const file=(name,b)=>{ const n=str(name), p=put(b instanceof Uint8Array?b:new Uint8Array(b)); x.mm_file(n,p,b.byteLength??b.length); x.mm_free(n); x.mm_free(p); };
    file('a.aff',aff); file('a.dic',dic);
    const na=str('a.aff'), nd=str('a.dic'), h=x.mm_new(na,nd); x.mm_free(na); x.mm_free(nd);
    file('a.aff',new Uint8Array(0)); file('a.dic',new Uint8Array(0));   // Speicher freigeben
    const cstr=p=>{ const u=new Uint8Array(x.memory.buffer); let e=p; while(u[e]) e++; return td.decode(u.subarray(p,e)); };
    const call=(fn,w)=>{ const p=str(w); try{ return fn(h,p); } finally{ x.mm_free(p); } };
    return {
      spell:w=>!!call(x.mm_spell,w),
      suggest:w=>{ const p=call(x.mm_suggest,w); return cstr(p).split('\n').filter(Boolean); },
      add:w=>{ call(x.mm_add,w); }
    };
  }
  g.MMSpell={create};
})(typeof window!=='undefined'?window:globalThis);
