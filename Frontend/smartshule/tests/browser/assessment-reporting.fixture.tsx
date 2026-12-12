import React from 'react';
import {createRoot} from 'react-dom/client';
import {AuthProvider} from '../../src/context/AuthContext';
import {AssessmentToolsView} from '../../src/components/views/AssessmentToolsView';
createRoot(document.getElementById('root')!).render(<AuthProvider><AssessmentToolsView/></AuthProvider>);
