import {readFile} from 'node:fs/promises';
import {MongoClient} from 'mongodb';

const file=await readFile(new URL('../.env',import.meta.url),'utf8').catch(()=>'');
const values={...Object.fromEntries(file.split('\n').filter(line=>line.includes('=')).map(line=>{const index=line.indexOf('=');return [line.slice(0,index),line.slice(index+1)]})),...process.env};
if(!values.MONGODB_URI)throw new Error('MONGODB_URI is required in .env');
const client=new MongoClient(values.MONGODB_URI,{serverSelectionTimeoutMS:8000});
const database=values.MONGODB_TEST_DATABASE||'globalbridge_ai_test';
try{
  await client.connect();
  const collection=client.db(database).collection('verification_runs');
  const marker=`globalbridge-${Date.now()}`;
  const inserted=await collection.insertOne({marker,createdAt:new Date(),purpose:'isolated connectivity verification'});
  try{
    const record=await collection.findOne({_id:inserted.insertedId});
    if(record?.marker!==marker)throw new Error('Atlas readback did not match the inserted record');
    console.log(`Atlas connect, write and read succeeded in ${database}`);
  }finally{
    await collection.deleteOne({_id:inserted.insertedId});
  }
}catch(error){console.error('Atlas verification failed:',error.codeName||error.name);process.exitCode=1}
finally{await client.close()}
