import { entrar } from './ui/entrada.js';
import { montarBarra } from './ui/barra.js';

const net = await entrar();
montarBarra(net);
