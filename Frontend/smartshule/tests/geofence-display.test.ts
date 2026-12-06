import assert from 'node:assert/strict';
import {test} from 'node:test';
import {geofenceDisplayState,geofenceDisplay} from '../src/utils/geofenceDisplay';
const valid={configured:true,enabled:true,distance:0,radius:250,hasPosition:true,locating:false,error:null};
test('verified positions inside and on the boundary use the inside state; beyond it uses outside',()=>{
 for(const distance of [0,120,250])assert.equal(geofenceDisplayState({...valid,distance}),'inside');
 assert.equal(geofenceDisplayState({...valid,distance:251}),'outside');
 assert.match(geofenceDisplay.inside.panel,/emerald/);assert.match(geofenceDisplay.outside.panel,/primary/);
});
test('denied GPS and stale or invalid positions never claim verified inside status',()=>{
 assert.equal(geofenceDisplayState({...valid,error:'Location denied'}),'unknown');
 assert.equal(geofenceDisplayState({...valid,hasPosition:false}),'unknown');
 assert.equal(geofenceDisplayState({...valid,distance:null}),'unknown');
 assert.equal(geofenceDisplayState({...valid,distance:NaN}),'unknown');
 assert.equal(geofenceDisplayState({...valid,locating:true}),'locating');
});
test('disabled verification follows school policy without labelling a denied location as within the compound',()=>{
 const state=geofenceDisplayState({...valid,enabled:false,hasPosition:false,error:'Denied'});
 assert.equal(state,'disabled');assert.doesNotMatch(geofenceDisplay[state].title,/Within|Authorized/);
 assert.equal(geofenceDisplayState({...valid,enabled:false}),'inside');
 assert.equal(geofenceDisplayState({...valid,enabled:false,distance:300}),'outside');
});
test('unavailable school settings cannot be replaced by a zero-distance verified state',()=>{
 assert.equal(geofenceDisplayState({...valid,configured:false}),'unavailable');
});
