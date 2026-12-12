import React from 'react';
import {createRoot} from 'react-dom/client';
import {AuthProvider} from '../../src/context/AuthContext';
import {TransportManagementView} from '../../src/components/views/TransportManagementView';
createRoot(document.getElementById('root')!).render(<AuthProvider><TransportManagementView/></AuthProvider>);
