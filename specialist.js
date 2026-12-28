import {match} from './domain.js';
const job={skills:['React','JavaScript','TypeScript','REST']};
const questions={React:'How would you avoid unnecessary renders in a search page?',JavaScript:'How would you handle a failed network request?',TypeScript:'How would you define a type for a job listing and handle missing fields?',REST:'How would you fetch a list of jobs and handle a 404 response?'};
onmessage=({data})=>{
 if(self.name==='reviewer'){
 const {hits,gaps,score}=match(job,{skills:data.text});
 postMessage({hits,gaps,score});
 }else{
 const focus=data.focus in questions?data.focus:'REST';
 postMessage({question:questions[focus],focus});
 }
}
