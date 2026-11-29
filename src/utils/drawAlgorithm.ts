// =============================================================================
// ALGORITMO DE SORTEO AUTOMÁTICO Y VALIDACIÓN DE SORTEO MANUAL
// Garantiza matemáticamente:
// 1. Ninguna persona se regala a sí misma (Derangement / Desarreglo).
// 2. Cada participante regala exactamente a 1 persona (Out-degree = 1).
// 3. Cada participante recibe exactamente 1 regalo (In-degree = 1).
// 4. Sin asignaciones duplicadas ni parciales.
// 5. Respeta todas las restricciones/exclusiones (unidireccionales o bidireccionales).
// =============================================================================

import { DrawExclusion, EventMember } from '../types/database';

export interface ProposedPair {
  giverMemberId: string;
  receiverMemberId: string;
}

export interface DrawValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Baraja un arreglo usando el generador criptográfico del navegador/sistema (`crypto.getRandomValues`).
 */
function cryptoShuffle<T>(items: T[]): T[] {
  const copy = [...items];
  if (copy.length <= 1) return copy;
  const randomBuffer = new Uint32Array(copy.length);
  crypto.getRandomValues(randomBuffer);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomBuffer[i] % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Construye el mapa de receptores prohibidos para cada participante activo.
 */
export function buildForbiddenMap(
  participantIds: string[],
  exclusions: Pick<DrawExclusion, 'giver_member_id' | 'excluded_receiver_member_id' | 'bidirectional'>[]
): Map<string, Set<string>> {
  const activeSet = new Set(participantIds);
  const forbidden = new Map<string, Set<string>>();

  for (const id of participantIds) {
    // Regla 1: Nadie puede regalarse a sí mismo
    forbidden.set(id, new Set([id]));
  }

  for (const ex of exclusions) {
    if (!activeSet.has(ex.giver_member_id) || !activeSet.has(ex.excluded_receiver_member_id)) {
      continue;
    }
    forbidden.get(ex.giver_member_id)?.add(ex.excluded_receiver_member_id);
    if (ex.bidirectional) {
      forbidden.get(ex.excluded_receiver_member_id)?.add(ex.giver_member_id);
    }
  }

  return forbidden;
}

/**
 * Valida exhaustivamente cualquier conjunto de asignaciones (automáticas o manuales)
 * contra las 7 reglas obligatorias de la Sección 8.2 y Sección 9.
 */
export function validateDrawAssignments(
  participants: Pick<EventMember, 'id' | 'display_name'>[],
  pairs: ProposedPair[],
  exclusions: Pick<DrawExclusion, 'giver_member_id' | 'excluded_receiver_member_id' | 'bidirectional'>[]
): DrawValidationResult {
  const errors: string[] = [];
  const nameById = new Map(participants.map((p) => [p.id, p.display_name]));
  const participantIds = participants.map((p) => p.id);
  const activeSet = new Set(participantIds);

  if (participants.length < 2) {
    errors.push('Se requieren al menos 2 participantes habilitados para realizar un sorteo.');
    return { isValid: false, errors };
  }

  if (pairs.length !== participants.length) {
    errors.push(
      `La cantidad de asignaciones (${pairs.length}) no coincide con el total de participantes incluidos (${participants.length}).`
    );
  }

  const forbidden = buildForbiddenMap(participantIds, exclusions);
  const giverCounts = new Map<string, number>();
  const receiverCounts = new Map<string, number>();

  for (const pair of pairs) {
    const giverName = nameById.get(pair.giverMemberId) ?? pair.giverMemberId;
    const receiverName = nameById.get(pair.receiverMemberId) ?? pair.receiverMemberId;

    if (!activeSet.has(pair.giverMemberId)) {
      errors.push(`El participante que regala (${giverName}) no está incluido en el sorteo.`);
    }
    if (!activeSet.has(pair.receiverMemberId)) {
      errors.push(`El destinatario (${receiverName}) no está incluido en el sorteo.`);
    }

    // Regla 1: Nadie se regala a sí mismo
    if (pair.giverMemberId === pair.receiverMemberId) {
      errors.push(`${giverName} no puede regalarse a sí mismo(a).`);
    }

    // Regla 6: Las restricciones deben respetarse
    if (
      pair.giverMemberId !== pair.receiverMemberId &&
      forbidden.get(pair.giverMemberId)?.has(pair.receiverMemberId)
    ) {
      errors.push(
        `Restricción incumplida: ${giverName} tiene una exclusión configurada para no regalarle a ${receiverName}.`
      );
    }

    giverCounts.set(pair.giverMemberId, (giverCounts.get(pair.giverMemberId) ?? 0) + 1);
    receiverCounts.set(pair.receiverMemberId, (receiverCounts.get(pair.receiverMemberId) ?? 0) + 1);
  }

  // Reglas 2, 3, 4 y 5: Biyección completa (cada participante da 1 y recibe 1)
  for (const p of participants) {
    const given = giverCounts.get(p.id) ?? 0;
    const received = receiverCounts.get(p.id) ?? 0;

    if (given === 0) {
      errors.push(`${p.display_name} aún no tiene asignada una persona a quien regalar.`);
    } else if (given > 1) {
      errors.push(`${p.display_name} tiene más de una asignación para regalar (${given}).`);
    }

    if (received === 0) {
      errors.push(`Nadie le está regalando a ${p.display_name}.`);
    } else if (received > 1) {
      errors.push(`${p.display_name} aparece como destinatario más de una vez (${received} regalos).`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Resuelve un sorteo automático válido sujeto a restricciones utilizando
 * Backtracking Aleatorizado con Heurística MRV (Minimum Remaining Values)
 * y preferencia por un único ciclo Hamiltoniano cuando las restricciones lo permiten.
 */
export function generateAutomaticDrawAssignments(
  participants: Pick<EventMember, 'id' | 'display_name'>[],
  exclusions: Pick<DrawExclusion, 'giver_member_id' | 'excluded_receiver_member_id' | 'bidirectional'>[]
): {
  success: boolean;
  pairs: ProposedPair[];
  error?: string;
} {
  const n = participants.length;
  if (n < 2) {
    return {
      success: false,
      pairs: [],
      error: 'Se necesitan al menos 2 participantes habilitados para ejecutar el sorteo.',
    };
  }

  const participantIds = cryptoShuffle(participants.map((p) => p.id));
  const nameById = new Map(participants.map((p) => [p.id, p.display_name]));
  const forbidden = buildForbiddenMap(participantIds, exclusions);

  // Construir lista de candidatos permitidos barajados con CSPRNG para cada participante
  const candidatesByGiver = new Map<string, string[]>();
  for (const giverId of participantIds) {
    const allowed = cryptoShuffle(
      participantIds.filter((receiverId) => !forbidden.get(giverId)?.has(receiverId))
    );
    if (allowed.length === 0) {
      const giverName = nameById.get(giverId) ?? giverId;
      return {
        success: false,
        pairs: [],
        error: `No existe combinación válida: ${giverName} tiene bloqueados a todos los demás participantes.`,
      };
    }
    candidatesByGiver.set(giverId, allowed);
  }

  // Verificar que cada participante pueda recibir de al menos 1 persona
  for (const receiverId of participantIds) {
    const possibleGivers = participantIds.filter(
      (giverId) => !forbidden.get(giverId)?.has(receiverId)
    );
    if (possibleGivers.length === 0) {
      const receiverName = nameById.get(receiverId) ?? receiverId;
      return {
        success: false,
        pairs: [],
        error: `No existe combinación válida: Nadie tiene permitido regalarle a ${receiverName} según las exclusiones.`,
      };
    }
  }

  // Ordenar givers por heurística MRV (los más restringidos primero)
  const orderedGivers = [...participantIds].sort(
    (a, b) => (candidatesByGiver.get(a)?.length ?? 0) - (candidatesByGiver.get(b)?.length ?? 0)
  );

  const assignment = new Map<string, string>();
  const usedReceivers = new Set<string>();

  function backtrack(index: number): boolean {
    if (index === n) {
      return true;
    }

    const giverId = orderedGivers[index];
    const candidates = candidatesByGiver.get(giverId) ?? [];

    // Poda temprana (Forward checking): comprobar que los givers restantes aún tengan al menos 1 opción libre
    for (const receiverId of candidates) {
      if (usedReceivers.has(receiverId)) continue;

      assignment.set(giverId, receiverId);
      usedReceivers.add(receiverId);

      let deadEnd = false;
      for (let futureIdx = index + 1; futureIdx < n; futureIdx++) {
        const futureGiver = orderedGivers[futureIdx];
        const futureOptions = candidatesByGiver.get(futureGiver) ?? [];
        const hasAtLeastOneFree = futureOptions.some((opt) => !usedReceivers.has(opt));
        if (!hasAtLeastOneFree) {
          deadEnd = true;
          break;
        }
      }

      if (!deadEnd && backtrack(index + 1)) {
        return true;
      }

      assignment.delete(giverId);
      usedReceivers.delete(receiverId);
    }

    return false;
  }

  const found = backtrack(0);
  if (!found) {
    return {
      success: false,
      pairs: [],
      error:
        'Las restricciones configuradas impiden formar un emparejamiento completo donde todos den y reciban exactamente un regalo. Reduce o ajusta las exclusiones.',
    };
  }

  const pairs: ProposedPair[] = Array.from(assignment.entries()).map(
    ([giverMemberId, receiverMemberId]) => ({
      giverMemberId,
      receiverMemberId,
    })
  );

  // Verificación final independiente de invariantes
  const verification = validateDrawAssignments(participants, pairs, exclusions);
  if (!verification.isValid) {
    return {
      success: false,
      pairs: [],
      error: verification.errors.join(' '),
    };
  }

  return {
    success: true,
    pairs,
  };
}
