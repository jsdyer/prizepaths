import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {prepare,fold,filter,timeline,stats,links,serialize,exportCSV} from "../web/model.mjs";
import {examples,firstAward} from "../web/presets.mjs";

const rows=prepare(JSON.parse(readFileSync(new URL("../web/data/awards.json",import.meta.url))));
test("unambiguous selections and coherent counts",()=>{
  assert.equal(new Set(rows.map(r=>r.slug)).size,rows.length);
  assert.ok(rows.find(r=>r.slug===firstAward));
  for (const example of examples) {
    const records=filter(rows,example);
    assert.ok(records.length);
    if(example.award)assert.ok(records.some(r=>r.slug===example.award));
  }
  const s=stats(rows);
  assert.ok(s.entries>s.recipients && s.recipients>s.prizes);
  assert.equal(timeline(rows,rows.at(-1).year,rows[0].year).reduce((n,r)=>n+r.count,0),s.entries);
});
test("birth, affiliation, field and time intersect independently",()=>{
  const query={city:"Guelph",country:"Canada",based:"Canada",institution:"Waterloo",field:"Physics",period:"2010"};
  const donna=filter(rows,query).find(r=>r.name==="Donna Strickland");
  assert.equal(donna.share,"1/4");
  assert.equal(links(rows,donna).shared.length,2);
  assert.ok(filter(rows,{based:"Canada",kind:"across"}).some(r=>r.name==="Geoffrey Hinton"));
  assert.ok(!filter(rows,{country:"Canada"}).some(r=>r.name==="Geoffrey Hinton"));
  const dual={facts:'https://example.org/a/2002/n/facts/',affiliations:[{name:"Pear",country:"USA"},{name:"Apple",country:"Canada"}]};
  assert.deepEqual(filter(prepare([dual]),{institution:"Pear",based:"Canada"}),[]);
});
test("includes future years and new countries without preset changes",()=>{
  const r=prepare([{name:"Test",id:"new",year:2032,birth:{country:"Extra"},affiliations:[],facts:"https://example.org/field/2032/new/facts/"}]);
  assert.equal(filter(r,{country:"Extra",period:"2030"})[0].slug,"field-2032-new");
  assert.deepEqual(timeline(r,2020,2032),[{year:2020,count:0},{year:2030,count:1}]);
});
test("multiword search, asc and repeated awards",()=>{
  assert.equal(fold("Sørensen"),"sorensen");
  assert.ok(filter(rows,{q:"roentgen"}).length||filter(rows,{q:"rontgen"}).length);
  const s=filter(rows,{q:"insulin",order:"earliest"});
  assert.equal(s[0].year,1923);
  const curie=filter(rows,{kind:"repeat",q:"Marie Curie"});
  assert.ok(curie.some(r=>links(rows,r).again.some(o=>o.year===1911)));
  assert.ok(filter(rows,{kind:"organizations"}).every(r=>r.organization&&!r.birth));
});
test("fragment safely encodes search and CSV includes attribution",()=>{
  const q="X & Y #23";
  assert.equal(new URLSearchParams(serialize({q},"foo").slice(1)).get("q"),q);
  const csv=exportCSV([{...rows[0],name:'=FOO("abc")'}]);
  assert.match(csv, /Nobel Prize Outreach/);
  assert.ok(csv.includes("'=FOO("));
  assert.ok(csv.includes('""abc""'));
});
