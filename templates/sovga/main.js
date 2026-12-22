import config from '@wedding-config';
import { mountSovga } from './app.js';
import { logError } from '../_ny/core';

mountSovga(config).catch(logError);
