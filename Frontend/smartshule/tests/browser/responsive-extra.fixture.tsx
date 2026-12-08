import React from 'react';
import {createRoot} from 'react-dom/client';
import {AuthProvider} from '../../src/context/AuthContext';
import {AppErrorBoundary} from '../../src/components/common/AppErrorBoundary';
import {Header} from '../../src/components/Header';
import {CashFlowLedgerView} from '../../src/components/views/CashFlowLedgerView';
import {SchemeOfWorkBuilderView} from '../../src/components/views/SyllabusCoveragePlanView';
import {LandingPage} from '../../src/components/landing/LandingPage';
import InteractiveLearningLab from '../../src/components/landing/InteractiveLearningLab';
import {LoginPage} from '../../src/components/auth/LoginPage';
import {ChangePasswordPage} from '../../src/components/auth/ChangePasswordPage';

const view=new URLSearchParams(location.search).get('view');
const content=view==='cashflow-ledger'?<CashFlowLedgerView/>:view==='scheme-of-work-builder'?<SchemeOfWorkBuilderView onNavigateTab={()=>{}}/>:view==='login'?<LoginPage onSuccess={()=>{}} onNavigateLanding={()=>{}}/>:view==='change-password'?<ChangePasswordPage user={{id:'fixture-user',fullName:'Fixture User',firstName:'Fixture',lastName:'User',email:'fixture@example.test'} as any} onSuccess={()=>{}} onLogout={()=>{}}/>:view==='learning-lab'?<InteractiveLearningLab/>:<LandingPage/>;
// These are the production components; only the surrounding fixture selects a route.
const portal=['cashflow-ledger','scheme-of-work-builder'].includes(view||'');
createRoot(document.getElementById('root')!).render(<AppErrorBoundary><AuthProvider>{portal?<div className="school-portal"><Header currentTerm="Term 3" onChangeTerm={()=>{}} onToggleMobile={()=>{}} students={[]} teachers={[]}/><main className="portal-content mx-auto max-w-7xl p-3 sm:p-6">{content}</main></div>:<main>{content}</main>}</AuthProvider></AppErrorBoundary>);
