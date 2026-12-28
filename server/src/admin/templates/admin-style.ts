/** The colours of the game and of its letters. */
export const ADMIN_STYLE = `
:root{color-scheme:dark;--bg:#0b1424;--card:#131f36;--field:#0b1526;--line:#263653;--text:#e8eef7;--muted:#9fb0c9;--link:#7fd0ff;--green:#35683f;--green-edge:#1a3a1f;--red:#8f3434;--red-edge:#521a1a;--gold:#e8c26a}
*{box-sizing:border-box;margin:0}
html{scrollbar-gutter:stable}
[hidden]{display:none!important}
body{min-height:100vh;background:var(--bg);color:var(--text);font:16px/1.5 Nunito,'Segoe UI',Arial,sans-serif}
a{color:var(--link)}
h1{font-size:22px;font-weight:800}
h2{font-size:20px;font-weight:800;line-height:1.3}
:focus-visible{outline:3px solid var(--link);outline-offset:2px}

header{position:sticky;top:0;z-index:1;display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px;padding:12px max(16px,calc((100% - 1040px)/2));background:var(--card);border-bottom:1px solid var(--line)}
nav{display:flex;flex:1;gap:4px;overflow-x:auto}
nav a{padding:8px 14px;border-radius:10px;color:var(--muted);font-weight:700;text-decoration:none;white-space:nowrap}
nav a:hover{color:var(--text)}
nav a[aria-current]{background:var(--bg);color:var(--text)}
.state{display:inline-flex;align-items:center;gap:8px;color:var(--text);font-weight:700;text-decoration:none}
.state::before{content:'';width:10px;height:10px;border-radius:50%;background:var(--muted)}
.state[data-state=open]::before{background:#5fc873}
.state[data-state=planned]::before{background:var(--gold)}
.state[data-state=closed]::before{background:#f07272}

main{width:min(1040px,100% - 32px);margin:0 auto;padding:24px 0 48px}
section{display:grid;gap:16px}
.card{padding:20px;background:var(--card);border:1px solid var(--line);border-radius:14px}
.muted{color:var(--muted)}
.error{color:#ff9d9d;font-weight:700}
.error:empty{display:none}

.stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.stats div{padding:16px;background:var(--card);border:1px solid var(--line);border-radius:14px}
.stats dt{color:var(--muted);font-size:15px}
.stats dd{font-size:28px;font-weight:800;line-height:1.3}
.stats small{display:block;color:var(--muted);font-size:14px;font-weight:400}

form{display:grid;gap:14px}
label{display:grid;gap:5px;font-weight:700}
label small{color:var(--muted);font-weight:400}
input,select,textarea{width:100%;padding:10px 12px;background:var(--field);border:1px solid #3a4d70;border-radius:10px;color:var(--text);font:inherit;font-weight:400}
textarea{min-height:76px;resize:vertical}
input[type=checkbox]{width:18px;height:18px;accent-color:#5fc873}
.check{display:flex;align-items:center;gap:8px;white-space:nowrap}
.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
.row{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.search input[type=search]{flex:1 1 260px;width:auto}

button{padding:10px 20px;border:0;border-bottom:4px solid #1b2944;border-radius:10px;background:#2b3e61;color:#fff;font:inherit;font-weight:800;cursor:pointer}
button:hover{filter:brightness(1.12)}
button:disabled{opacity:.6;cursor:wait}
button.green{background:var(--green);border-color:var(--green-edge)}
button.red{background:var(--red);border-color:var(--red-edge)}
button.plain{padding:0;border:0;background:none;color:var(--link);font-weight:400;font-size:14px}

.players{display:grid;gap:10px;padding:0;list-style:none}
.players li{display:flex;flex-wrap:wrap;align-items:center;gap:10px 20px;padding:14px 18px;background:var(--card);border:1px solid var(--line);border-radius:14px}
.players li>div{flex:1 1 300px;min-width:0;overflow-wrap:anywhere}
.players strong{font-size:17px}
.tag{display:inline-block;margin-left:8px;padding:0 9px;border:1px solid currentColor;border-radius:20px;color:var(--gold);font-size:13px;font-weight:700}
.tag.bad{color:#ff9d9d}

.docs{display:grid;grid-template-columns:250px minmax(0,1fr);align-items:start;gap:16px}
.docs #doc-list{display:grid;padding:8px;list-style:none}
#doc-list button{width:100%;padding:8px 12px;border:0;background:none;color:var(--muted);font-weight:600;text-align:left}
#doc-list button[aria-current]{background:var(--bg);color:var(--text)}
.doc{overflow-wrap:anywhere}
.doc>*+*{margin-top:14px}
.doc h2{margin-top:28px}
.doc ul,.doc ol{padding-left:24px}
.doc code{padding:1px 5px;background:var(--bg);border-radius:5px;font-size:14px}
.doc pre{padding:14px;overflow-x:auto;background:var(--bg);border-radius:10px}
.doc pre code{padding:0}
.doc table{display:block;overflow-x:auto;border-collapse:collapse;overflow-wrap:normal}
.doc th,.doc td{padding:8px 12px;border:1px solid var(--line);text-align:left}

dialog{width:min(460px,calc(100% - 24px));margin:auto;padding:24px;background:var(--card);border:1px solid var(--line);border-radius:16px;color:var(--text)}
dialog::backdrop{background:rgba(3,8,18,.72)}
.actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:10px}
.login{display:grid;place-items:center;min-height:100vh;padding:16px}
.login .card{display:grid;gap:16px;width:min(400px,100%);padding:28px}

@media (max-width:760px){
nav{order:1;flex:1 0 100%;flex-wrap:wrap}
.state{margin-left:auto}
.docs{grid-template-columns:1fr}
}
`;
