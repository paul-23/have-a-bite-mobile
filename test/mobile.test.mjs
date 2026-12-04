import {test} from 'node:test';
import assert from 'node:assert/strict';
import {invitationUrl,roomCodeFromUrl} from '../src/mobile-utils.js';
const base='https://hdp-online.onrender.com/';
test('enlace público',()=>assert.equal(invitationUrl(base,'ABC234'),base+'?room=ABC234'));
test('código y enlace pegado',()=>{assert.equal(roomCodeFromUrl('abc234',base),'ABC234');assert.equal(roomCodeFromUrl(base+'?room=abc234',base),'ABC234');});
test('rechaza entradas inválidas',()=>{assert.equal(roomCodeFromUrl('https://evil.example/?room=ABC234',base),null);assert.equal(roomCodeFromUrl('OOOOOO',base),null);assert.throws(()=>invitationUrl('http://localhost','ABC234'));});
