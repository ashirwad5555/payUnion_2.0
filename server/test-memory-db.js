// Isolated test fixture. Runtime configuration rejects this adapter outside APP_ENV=test.
import {ObjectId} from 'mongodb';

const equal=(a,b)=>a?.toString?.()===b?.toString?.();
function matches(doc,query={}){
  return Object.entries(query).every(([key,wanted])=>{
    const actual=doc[key];
    if(wanted&&typeof wanted==='object'&&!(wanted instanceof ObjectId)&&!(wanted instanceof Date)){
      if('$gt' in wanted)return actual>wanted.$gt;
      if('$exists' in wanted)return (actual!==undefined)===wanted.$exists;
    }
    return equal(actual,wanted);
  });
}
class MemoryCollection{
  rows=[]; indexes=[];
  async createIndex(spec,options={}){this.indexes.push({spec,options});return Object.keys(spec).join('_')}
  async insertOne(doc){for(const index of this.indexes.filter(x=>x.options.unique)){const keys=Object.keys(index.spec);if(this.rows.some(row=>keys.every(k=>equal(row[k],doc[k])))){const error=new Error('Duplicate key');error.code=11000;throw error}}doc._id??=new ObjectId();this.rows.push(doc);return {insertedId:doc._id}}
  async findOne(query){return this.rows.find(row=>matches(row,query))||null}
  find(query={}){let rows=this.rows.filter(row=>matches(row,query));return {sort(spec){const [key,dir]=Object.entries(spec)[0];rows.sort((a,b)=>(a[key]>b[key]?1:a[key]<b[key]?-1:0)*dir);return this},skip(n){rows=rows.slice(n);return this},limit(n){rows=rows.slice(0,n);return this},async toArray(){return rows}}}
  async countDocuments(query={}){return this.rows.filter(row=>matches(row,query)).length}
  async updateOne(query,update){const row=await this.findOne(query);if(!row)return {matchedCount:0,modifiedCount:0};Object.assign(row,update.$set||{});return {matchedCount:1,modifiedCount:1}}
  async deleteOne(query){const i=this.rows.findIndex(row=>matches(row,query));if(i<0)return {deletedCount:0};this.rows.splice(i,1);return {deletedCount:1}}
  async findOneAndUpdate(query,update){const row=await this.findOne(query);if(!row)return null;Object.assign(row,update.$set||{});return row}
}
export function createTestDatabase(){const collections=new Map();return {collection(name){if(!collections.has(name))collections.set(name,new MemoryCollection());return collections.get(name)},async command(){return {ok:1}}}}
