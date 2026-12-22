import config from '@wedding-config';
import { mountOsmonYil } from './app.js';
import { logError } from '../_ny/core';

mountOsmonYil(config).catch(logError);
