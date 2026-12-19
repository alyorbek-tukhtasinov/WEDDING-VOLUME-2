// «Qorli kecha» — sayt kirish nuqtasi (config build vaqtida @wedding-config orqali beriladi)
import config from '@wedding-config';
import { mountQorli } from './app';
import type { NyConfig } from '../_ny/core';

mountQorli(config as unknown as NyConfig);
