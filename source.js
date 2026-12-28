import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js';
import {z} from 'zod';
const server=new McpServer({name:'careerbridge-skills',version:'1.0.0'});
const client=new Client({name:'careerbridge-chat',version:'1.0.0'});
function delegate(name,data){
 return new Promise((resolve,reject)=>{
 const w=new Worker('./specialist.js',{type:'module',name});
 w.onmessage=e=>{w.terminate();resolve({content:[{type:'text',text:JSON.stringify(e.data)}]})};
 w.onerror=()=>{w.terminate();reject(Error('Worker unavailable'))};w.postMessage(data);
 });
}
server.registerTool('check_cv',{description:'Check skill coverage against the frontend role',inputSchema:{text:z.string().max(500)}},args=>delegate('reviewer',args));
server.registerTool('practice',{description:'Pick a practice question for one skill',inputSchema:{focus:z.string()}},args=>delegate('coach',args));
const form=document.querySelector('form'),trace=document.querySelector('#trace'),log=document.querySelector('#log'),input=form.querySelector('input'),button=form.querySelector('button');
const say=(t,user=false)=>{const p=document.createElement('p');p.textContent=t;if(user)p.className='user';log.append(p);log.scrollTop=log.scrollHeight};
button.disabled=true;
const [a,b]=InMemoryTransport.createLinkedPair();
await Promise.all([server.connect(a),client.connect(b)]);
const tools=await client.listTools();
trace.textContent='MCP connected. Available tools: '+tools.tools.map(t=>t.name).join(', ');
button.disabled=false;
let last='React and JavaScript';
async function call(name,args){const r=await client.callTool({name,arguments:args});return JSON.parse(r.content[0].text)}
form.onsubmit=async e=>{
 e.preventDefault();const text=input.value.trim();if(!text)return;
 say(text,true);input.value='';button.disabled=true;
 try{
 if(!/^(practice|interview|practise|give me a question)[.!?]*$/i.test(text))last=text;
 const r=await call('check_cv',{text:last});
 const q=await call('practice',{focus:r.gaps[0]||'REST'});
 say('Skill match: '+r.score+'%. Found: '+(r.hits.join(', ')||'none')+'. Missing: '+(r.gaps.join(', ')||'none')+'.\n'+q.focus+' practice: '+q.question);
 trace.textContent='MCP tools/call  ·  check_cv (reviewer)  ·  practice (coach)';
 }catch{say('Unable to reach the practice tools. Reload and retry.')}
 button.disabled=false;input.placeholder='Try adding TypeScript or REST';input.focus();
};
