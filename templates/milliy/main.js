import config from '@wedding-config';
import { mountMilliy } from './app.js';
import { logError } from '../_ny/core';

mountMilliy(config).catch(logError);
