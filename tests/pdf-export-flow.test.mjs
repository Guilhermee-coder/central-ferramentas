import test from 'node:test';
import assert from 'node:assert/strict';
import { exportPreparedPdf } from '../src/features/exports/exportFlow.mjs';
const pdf = () => new Blob(['%PDF-1.4\nmock'], {type:'application/pdf'});
test('PDF: preparar antes de consumir cota e entregar', async () => {
 const calls=[];assert.equal(await exportPreparedPdf({prepare:()=>{calls.push('prepare');return pdf()},authorize:()=>{calls.push('authorize');return {allowed:true}},deliver:()=>{calls.push('deliver')}}),true);assert.deepEqual(calls,['prepare','authorize','deliver']);
});
test('PDF: falha ao gerar nao consome cota',async()=>{await assert.rejects(exportPreparedPdf({prepare:()=>{throw Error('generation')},authorize:()=>assert.fail(),deliver:()=>assert.fail()}),/generation/)});
test('PDF: cota negada nao entrega arquivo',async()=>{assert.equal(await exportPreparedPdf({prepare:pdf,authorize:()=>({allowed:false}),deliver:()=>assert.fail()}),false)});
test('PDF: erro de autorizacao nao entrega arquivo',async()=>{await assert.rejects(exportPreparedPdf({prepare:pdf,authorize:()=>{throw Error('offline')},deliver:()=>assert.fail()}),/offline/)});
test('PDF: blob invalido nao consome cota',async()=>{await assert.rejects(exportPreparedPdf({prepare:()=>new Blob([]),authorize:()=>assert.fail(),deliver:()=>assert.fail()}),/PDF válido/)});
