import {applySettings} from './settings-store.ts';
if(process.env.NODE_ENV!=='test')applySettings();
