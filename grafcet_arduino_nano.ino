/* ============================================================================
 * Código Wiring/C++ gerado automaticamente pelo GrafcetEditor (OficinaBR)
 * Plataforma Alvo : Arduino Nano / Uno (ATmega328P)
 * Arquitetura     : AVR (10-bit ADC @ 5V)
 * Padrão          : IEC 60848 (Ciclo de varredura não-bloqueante via millis())
 * ============================================================================ */

#include <Arduino.h>

// Configurações Gerais de Hardware
#define SCAN_INTERVAL_MS   20UL
#define INPUT_ACTIVE_LOW   true
#define RELAY_ACTIVE_LOW   false
#define ADC_MAX_COUNTS     1023.0f
#define ADC_VREF_VOLTS     5.00f

// Mapeamento de Entradas Digitais (I)
const uint8_t PIN_I3 = 4;
const uint8_t PIN_I4 = 5;

// Mapeamento de Saídas Digitais / Relés (Q)
const uint8_t PIN_Q1 = 6;
const uint8_t PIN_Q2 = 7;
const uint8_t PIN_Q3 = 8;
const uint8_t PIN_Q4 = 9;
const uint8_t PIN_Q5 = 2;
const uint8_t PIN_Q6 = 3;

// Mapeamento de Entradas Analógicas (A)
const uint8_t PIN_A1 = A0;

// Estados do GRAFCET (1-indexado até M4)
bool M[5] = {false};
bool M_next[5] = {false};
bool I[5] = {false};
bool Q[7] = {false};
float A_volts[2] = {0.0f};

// Temporizadores (1=TON, 2=TOFF, 3=INTERMITENTE)
struct GrafcetTimer {
  uint8_t funct;
  unsigned long presetMs;
  unsigned long offsetMs;
  unsigned long elapsedMs;
  bool trigger;
  bool done;
};
bool T[5] = {false};
GrafcetTimer timerCfg[5];

unsigned long lastScanMs = 0;

void readInputs() {
  I[3] = INPUT_ACTIVE_LOW ? (digitalRead(PIN_I3) == LOW) : (digitalRead(PIN_I3) == HIGH);
  I[4] = INPUT_ACTIVE_LOW ? (digitalRead(PIN_I4) == LOW) : (digitalRead(PIN_I4) == HIGH);
  A_volts[1] = (analogRead(PIN_A1) * ADC_VREF_VOLTS) / ADC_MAX_COUNTS;
}

void updateTimers(unsigned long dtMs) {
  // T1
  {
    GrafcetTimer &tm = timerCfg[1];
    if (tm.funct == 2) { // TOFF
      if (tm.trigger) { tm.done = true; tm.elapsedMs = 0; }
      else if (tm.done) {
        tm.elapsedMs += dtMs;
        if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = false; }
      }
    } else if (tm.funct == 3) { // INTERMITENTE
      if (tm.trigger) {
        unsigned long tOn = tm.presetMs > 0 ? tm.presetMs : 1000UL;
        unsigned long tOff = tm.offsetMs > 0 ? tm.offsetMs : tOn;
        tm.elapsedMs = (tm.elapsedMs + dtMs) % (tOn + tOff);
        tm.done = (tm.elapsedMs < tOn);
      } else { tm.elapsedMs = 0; tm.done = false; }
    } else { // TON
      if (tm.trigger) {
        if (!tm.done) {
          tm.elapsedMs += dtMs;
          if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = true; }
        }
      } else { tm.elapsedMs = 0; tm.done = false; }
    }
    T[1] = tm.done;
  }
  // T2
  {
    GrafcetTimer &tm = timerCfg[2];
    if (tm.funct == 2) { // TOFF
      if (tm.trigger) { tm.done = true; tm.elapsedMs = 0; }
      else if (tm.done) {
        tm.elapsedMs += dtMs;
        if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = false; }
      }
    } else if (tm.funct == 3) { // INTERMITENTE
      if (tm.trigger) {
        unsigned long tOn = tm.presetMs > 0 ? tm.presetMs : 1000UL;
        unsigned long tOff = tm.offsetMs > 0 ? tm.offsetMs : tOn;
        tm.elapsedMs = (tm.elapsedMs + dtMs) % (tOn + tOff);
        tm.done = (tm.elapsedMs < tOn);
      } else { tm.elapsedMs = 0; tm.done = false; }
    } else { // TON
      if (tm.trigger) {
        if (!tm.done) {
          tm.elapsedMs += dtMs;
          if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = true; }
        }
      } else { tm.elapsedMs = 0; tm.done = false; }
    }
    T[2] = tm.done;
  }
  // T3
  {
    GrafcetTimer &tm = timerCfg[3];
    if (tm.funct == 2) { // TOFF
      if (tm.trigger) { tm.done = true; tm.elapsedMs = 0; }
      else if (tm.done) {
        tm.elapsedMs += dtMs;
        if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = false; }
      }
    } else if (tm.funct == 3) { // INTERMITENTE
      if (tm.trigger) {
        unsigned long tOn = tm.presetMs > 0 ? tm.presetMs : 1000UL;
        unsigned long tOff = tm.offsetMs > 0 ? tm.offsetMs : tOn;
        tm.elapsedMs = (tm.elapsedMs + dtMs) % (tOn + tOff);
        tm.done = (tm.elapsedMs < tOn);
      } else { tm.elapsedMs = 0; tm.done = false; }
    } else { // TON
      if (tm.trigger) {
        if (!tm.done) {
          tm.elapsedMs += dtMs;
          if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = true; }
        }
      } else { tm.elapsedMs = 0; tm.done = false; }
    }
    T[3] = tm.done;
  }
  // T4
  {
    GrafcetTimer &tm = timerCfg[4];
    if (tm.funct == 2) { // TOFF
      if (tm.trigger) { tm.done = true; tm.elapsedMs = 0; }
      else if (tm.done) {
        tm.elapsedMs += dtMs;
        if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = false; }
      }
    } else if (tm.funct == 3) { // INTERMITENTE
      if (tm.trigger) {
        unsigned long tOn = tm.presetMs > 0 ? tm.presetMs : 1000UL;
        unsigned long tOff = tm.offsetMs > 0 ? tm.offsetMs : tOn;
        tm.elapsedMs = (tm.elapsedMs + dtMs) % (tOn + tOff);
        tm.done = (tm.elapsedMs < tOn);
      } else { tm.elapsedMs = 0; tm.done = false; }
    } else { // TON
      if (tm.trigger) {
        if (!tm.done) {
          tm.elapsedMs += dtMs;
          if (tm.elapsedMs >= tm.presetMs) { tm.elapsedMs = tm.presetMs; tm.done = true; }
        }
      } else { tm.elapsedMs = 0; tm.done = false; }
    }
    T[4] = tm.done;
  }
}

void evaluateTransitions() {
  for (int i = 1; i <= 4; i++) M_next[i] = M[i];

  // Transição 1: Etapas [1] -> [2]
  if ((M[1]) && (T[1])) {
    M_next[1] = false;
    M_next[2] = true;
  }
  // Transição 2: Etapas [2] -> [3]
  if ((M[2]) && (T[2])) {
    M_next[2] = false;
    M_next[3] = true;
  }
  // Transição 3: Etapas [3] -> [4]
  if ((M[3]) && (T[3])) {
    M_next[3] = false;
    M_next[4] = true;
  }
  // Transição 4: Etapas [4] -> [1]
  if ((M[4]) && (T[4])) {
    M_next[4] = false;
    M_next[1] = true;
  }

  for (int i = 1; i <= 4; i++) M[i] = M_next[i];
}

void executeActions() {
  Q[1] = M[1];
  Q[2] = M[2];
  Q[3] = M[3] || M[4];
  Q[4] = M[3];
  Q[5] = M[4];
  Q[6] = M[1] || M[2];
  timerCfg[1].trigger = M[1];
  timerCfg[2].trigger = M[2];
  timerCfg[3].trigger = M[3];
  timerCfg[4].trigger = M[4];
}

void writeOutputs() {
  digitalWrite(PIN_Q1, (RELAY_ACTIVE_LOW ? !Q[1] : Q[1]) ? HIGH : LOW);
  digitalWrite(PIN_Q2, (RELAY_ACTIVE_LOW ? !Q[2] : Q[2]) ? HIGH : LOW);
  digitalWrite(PIN_Q3, (RELAY_ACTIVE_LOW ? !Q[3] : Q[3]) ? HIGH : LOW);
  digitalWrite(PIN_Q4, (RELAY_ACTIVE_LOW ? !Q[4] : Q[4]) ? HIGH : LOW);
  digitalWrite(PIN_Q5, (RELAY_ACTIVE_LOW ? !Q[5] : Q[5]) ? HIGH : LOW);
  digitalWrite(PIN_Q6, (RELAY_ACTIVE_LOW ? !Q[6] : Q[6]) ? HIGH : LOW);
}

void setup() {
  pinMode(PIN_I3, INPUT_PULLUP);
  pinMode(PIN_I4, INPUT_PULLUP);
  pinMode(PIN_Q1, OUTPUT);
  digitalWrite(PIN_Q1, RELAY_ACTIVE_LOW ? HIGH : LOW);
  pinMode(PIN_Q2, OUTPUT);
  digitalWrite(PIN_Q2, RELAY_ACTIVE_LOW ? HIGH : LOW);
  pinMode(PIN_Q3, OUTPUT);
  digitalWrite(PIN_Q3, RELAY_ACTIVE_LOW ? HIGH : LOW);
  pinMode(PIN_Q4, OUTPUT);
  digitalWrite(PIN_Q4, RELAY_ACTIVE_LOW ? HIGH : LOW);
  pinMode(PIN_Q5, OUTPUT);
  digitalWrite(PIN_Q5, RELAY_ACTIVE_LOW ? HIGH : LOW);
  pinMode(PIN_Q6, OUTPUT);
  digitalWrite(PIN_Q6, RELAY_ACTIVE_LOW ? HIGH : LOW);
  M[1] = true; // Etapa inicial
  timerCfg[1] = {1, 10000UL, 0UL, 0UL, false, false};
  timerCfg[2] = {1, 5000UL, 0UL, 0UL, false, false};
  timerCfg[3] = {1, 10000UL, 0UL, 0UL, false, false};
  timerCfg[4] = {1, 5000UL, 0UL, 0UL, false, false};
  lastScanMs = millis();
}

void loop() {
  unsigned long now = millis();
  unsigned long dtMs = now - lastScanMs;
  if (dtMs >= SCAN_INTERVAL_MS) {
    lastScanMs = now;
    readInputs();
    updateTimers(dtMs);
    evaluateTransitions();
    executeActions();
    writeOutputs();
  }
#if defined(ESP8266) || defined(ESP32)
  yield();
#endif
}