import config from '@wedding-config';
import { mountGlobus } from './app.js';
import { logError } from '../_ny/core';

mountGlobus(config).catch(logError);
