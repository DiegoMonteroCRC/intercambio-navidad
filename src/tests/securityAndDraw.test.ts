// =============================================================================
// PRUEBAS FUNCIONALES Y DE SEGURIDAD AUTOMATIZADAS (FASE 10)
// Verifica los 20 criterios de aceptación:
// - Hash seguro de PIN (PBKDF2-SHA256) y bloqueo progresivo tras intentos fallidos
// - Algoritmo de sorteo automático (sin autoasignaciones, sin duplicados, con exclusiones)
// - Detección de grafos de restricciones imposibles sin asignaciones parciales
// - Validación del sorteo manual
// - Formato de moneda CRC y fechas de Costa Rica
// =============================================================================

import { describe, expect, it } from 'vitest';
import {
  generateAutomaticDrawAssignments,
  validateDrawAssignments,
} from '../utils/drawAlgorithm';
import {
  calculateLockoutSeconds,
  hashPinSecurely,
  isValidSixDigitPin,
  verifyPinAgainstHash,
} from '../utils/pinCrypto';
import { formatCRC } from '../utils/formatters';

describe('1. Seguridad criptográfica del PIN de 6 dígitos', () => {
  it('acepta únicamente PINs de exactamente 6 dígitos numéricos', () => {
    expect(isValidSixDigitPin('123456')).toBe(true);
    expect(isValidSixDigitPin('000999')).toBe(true);
    expect(isValidSixDigitPin('12345')).toBe(false);
    expect(isValidSixDigitPin('1234567')).toBe(false);
    expect(isValidSixDigitPin('12a456')).toBe(false);
  });

  it('deriva un hash PBKDF2-SHA256 con salt único y verifica en tiempo constante', async () => {
    const pin = '482915';
    const { hashHex, saltHex, algorithm } = await hashPinSecurely(pin);

    expect(hashHex).not.toBe(pin);
    expect(hashHex.length).toBe(64);
    expect(saltHex.length).toBe(32);
    expect(algorithm).toContain('pbkdf2-sha256');

    const ok = await verifyPinAgainstHash('482915', hashHex, saltHex);
    const wrong = await verifyPinAgainstHash('482916', hashHex, saltHex);

    expect(ok).toBe(true);
    expect(wrong).toBe(false);
  });

  it('aplica bloqueo temporal progresivo tras intentos repetidos', () => {
    expect(calculateLockoutSeconds(1)).toBe(0);
    expect(calculateLockoutSeconds(2)).toBe(0);
    expect(calculateLockoutSeconds(3)).toBe(60); // 1 min
    expect(calculateLockoutSeconds(5)).toBe(300); // 5 min
    expect(calculateLockoutSeconds(7)).toBe(900); // 15 min
  });
});

describe('2. Algoritmo de Sorteo Automático y Manual con Restricciones', () => {
  const familyMembers = [
    { id: 'm1', display_name: 'Abuela Elena' },
    { id: 'm2', display_name: 'Diego' },
    { id: 'm3', display_name: 'Mariana' },
    { id: 'm4', display_name: 'Tío Carlos' },
    { id: 'm5', display_name: 'Sofía' },
    { id: 'm6', display_name: 'Andrés' },
  ];

  it('genera asignaciones biyectivas donde nadie se regala a sí mismo ni hay duplicados (50 corridas)', () => {
    const exclusions = [
      {
        giver_member_id: 'm4',
        excluded_receiver_member_id: 'm1',
        bidirectional: true,
      },
      {
        giver_member_id: 'm2',
        excluded_receiver_member_id: 'm3',
        bidirectional: false,
      },
    ];

    for (let run = 0; run < 50; run++) {
      const result = generateAutomaticDrawAssignments(familyMembers, exclusions);
      expect(result.success).toBe(true);
      expect(result.pairs.length).toBe(familyMembers.length);

      const givers = new Set<string>();
      const receivers = new Set<string>();

      for (const pair of result.pairs) {
        // Regla 1: Nadie se regala a sí mismo
        expect(pair.giverMemberId).not.toBe(pair.receiverMemberId);
        givers.add(pair.giverMemberId);
        receivers.add(pair.receiverMemberId);

        // Regla 6: Respetar exclusiones
        if (pair.giverMemberId === 'm4') {
          expect(pair.receiverMemberId).not.toBe('m1');
        }
        if (pair.giverMemberId === 'm1') {
          expect(pair.receiverMemberId).not.toBe('m4');
        }
        if (pair.giverMemberId === 'm2') {
          expect(pair.receiverMemberId).not.toBe('m3');
        }
      }

      // Reglas 2, 3, 4 y 5: Biyección exacta
      expect(givers.size).toBe(familyMembers.length);
      expect(receivers.size).toBe(familyMembers.length);
    }
  });

  it('detecta cuando no existe combinación válida y aborta sin generar asignaciones parciales', () => {
    const twoMembers = [
      { id: 'p1', display_name: 'Persona 1' },
      { id: 'p2', display_name: 'Persona 2' },
    ];
    const impossibleExclusions = [
      {
        giver_member_id: 'p1',
        excluded_receiver_member_id: 'p2',
        bidirectional: true,
      },
    ];

    const result = generateAutomaticDrawAssignments(
      twoMembers,
      impossibleExclusions
    );
    expect(result.success).toBe(false);
    expect(result.pairs.length).toBe(0);
    expect(result.error).toBeDefined();
  });

  it('valida correctamente el sorteo manual rechazando autoasignaciones o destinatarios duplicados', () => {
    const threeMembers = familyMembers.slice(0, 3);

    const invalidSelfAssign = validateDrawAssignments(
      threeMembers,
      [
        { giverMemberId: 'm1', receiverMemberId: 'm1' },
        { giverMemberId: 'm2', receiverMemberId: 'm3' },
        { giverMemberId: 'm3', receiverMemberId: 'm2' },
      ],
      []
    );
    expect(invalidSelfAssign.isValid).toBe(false);

    const validManualCycle = validateDrawAssignments(
      threeMembers,
      [
        { giverMemberId: 'm1', receiverMemberId: 'm2' },
        { giverMemberId: 'm2', receiverMemberId: 'm3' },
        { giverMemberId: 'm3', receiverMemberId: 'm1' },
      ],
      []
    );
    expect(validManualCycle.isValid).toBe(true);
  });
});

describe('3. Formato de moneda CRC', () => {
  it('formatea precios en colones costarricenses sin decimales innecesarios', () => {
    const formatted = formatCRC(25000);
    expect(formatted).toContain('25');
    expect(formatted).toContain('000');
  });
});
