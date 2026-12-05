import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {AuthProvider} from '../src/context/AuthContext.tsx';
import {SuperAdminDashboardView} from '../src/components/views/SuperAdminDashboardView.tsx';

test('the school overview uses accessible navigation and does not invent account totals or service health',()=>{
 const html=renderToStaticMarkup(<AuthProvider><SuperAdminDashboardView onNavigateTab={()=>{}} /></AuthProvider>);
 assert.match(html,/School overview/);
 assert.match(html,/Role responsibilities/);
 assert.match(html,/actual accounts and their status/);
 assert.match(html,/Unavailable/);
 assert.doesNotMatch(html,/8 Role Accounts Active|Zero unplanned service downtime|@superadmin/);
 assert.doesNotMatch(html,/<div[^>]+on[Cc]lick/);
 assert.match(html,/<button[^>]*type="button"[^>]*class="w-full text-left/);
});
