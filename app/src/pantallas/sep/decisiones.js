// S.E.P: cómo se ve cada decisión (texto, ícono, tono y ayuda). Las del método de Juan Diego (2026-12-04) y las del
// «Modo anterior» (reglas del 2026-12-02), que se ven según el modo de Ajustes.
import { ArrowDownCircle, Clock, Hourglass, Minus, PauseCircle, Power, RefreshCw, Shuffle, Store, TrendingUp } from 'lucide-react';

export const DECISION = {
  // el método de Juan Diego
  'escalar-vertical': { texto: 'Subir presupuesto', icono: TrendingUp, tono: 'bien', ayuda: 'CPA de 2 días al menos 20 % bajo tu máximo' },
  renovar: { texto: 'Renovar creativos', icono: RefreshCw, tono: 'aviso', ayuda: 'Empeoró: primero creativos nuevos' },
  'revisar-oferta': { texto: 'Revisar la oferta', icono: Store, tono: 'aviso', ayuda: 'Atrae pero no compran: landing, combo o precio' },
  'bajar-50': { texto: 'Bajar 50 %', icono: ArrowDownCircle, tono: 'mal', ayuda: 'Sigue mal o no va a llegar (regla del tercio)' },
  apagar: { texto: 'Apagar', icono: Power, tono: 'mal', ayuda: 'Ya renovaste y bajaste, y sigue mal' },
  esperando: { texto: 'Esperando lectura', icono: Clock, tono: 'neutro', ayuda: 'Faltan los 2 días desde el último cambio' },
  sostener: { texto: 'Sostener', icono: Minus, tono: 'neutro', ayuda: 'En tu máximo: déjalo igual' },
  sigue: { texto: 'Sigue', icono: Minus, tono: 'neutro', ayuda: 'Se decide por conjunto' },
  // el modo anterior
  escalar: { texto: 'Escalar', icono: TrendingUp, tono: 'bien', ayuda: 'Vende bien y sin fatiga' },
  variar: { texto: 'Hacer variaciones', icono: Shuffle, tono: 'aviso', ayuda: 'Rinde, pero se está cansando' },
  probando: { texto: 'Probando', icono: Hourglass, tono: 'neutro', ayuda: 'Todavía pocos datos' },
  pausar: { texto: 'Pausar', icono: PauseCircle, tono: 'mal', ayuda: 'Gasta sin vender' },
};
export const ORDEN_JD = ['escalar-vertical', 'renovar', 'revisar-oferta', 'bajar-50', 'apagar', 'esperando', 'sostener'];
export const ORDEN_ANTERIOR = ['escalar', 'variar', 'sostener', 'probando', 'pausar'];
