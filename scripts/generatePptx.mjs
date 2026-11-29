// =============================================================================
// GENERADOR DE PRESENTACIÓN POWERPOINT (.PPTX) — NAVIDAD FAMILIAR
// Crea una presentación corta (5 diapositivas), limpia, 100% editable en
// PowerPoint / Google Slides / Canva con la identidad visual navideña familiar.
// =============================================================================

import PptxGenJS from 'pptxgenjs';

const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_16x9'; // 10 x 5.625 pulgadas
pptx.author = 'Navidad Familiar';
pptx.company = 'Intercambio Familiar 2026';
pptx.subject = 'Guía rápida para participantes del intercambio navideño';
pptx.title = 'Navidad Familiar 2026 - Guía Rápida del Intercambio';

// Paleta de colores oficial Navidad Familiar
const COLORS = {
  PINE_DARK: '0F2D1E',
  PINE_MID: '173D2B',
  RED_CHRISTMAS: '9E1B1E',
  GOLD: 'D4AF37',
  GOLD_LIGHT: 'FEF08A',
  CREAM_BG: 'FBF8F3',
  CREAM_CARD: 'F3EDE2',
  WHITE: 'FFFFFF',
  TEXT_DARK: '1A2E22',
  TEXT_MUTED: '4B5E51',
};

function addTopFestiveBar(slide) {
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 10,
    h: 0.14,
    fill: { color: COLORS.RED_CHRISTMAS },
    line: { color: COLORS.RED_CHRISTMAS, width: 0 },
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0.14,
    w: 10,
    h: 0.05,
    fill: { color: COLORS.GOLD },
    line: { color: COLORS.GOLD, width: 0 },
  });
}

function addFooter(slide, pageNum) {
  slide.addText(
    'Navidad Familiar 2026  •  https://diegomonterocrc.github.io/intercambio-navidad/',
    {
      x: 0.5,
      y: 5.2,
      w: 7.5,
      h: 0.3,
      fontSize: 9.5,
      color: COLORS.TEXT_MUTED,
      fontFace: 'Calibri',
    }
  );
  slide.addText(`Diapositiva ${pageNum} de 5`, {
    x: 8.0,
    y: 5.2,
    w: 1.5,
    h: 0.3,
    fontSize: 9.5,
    align: 'right',
    bold: true,
    color: COLORS.PINE_DARK,
    fontFace: 'Calibri',
  });
}

// =============================================================================
// DIAPOSITIVA 1: PORTADA NAVIDEÑA
// =============================================================================
{
  const slide = pptx.addSlide();
  slide.background = { color: COLORS.PINE_DARK };

  // Franja dorada superior e inferior
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 10,
    h: 0.12,
    fill: { color: COLORS.GOLD },
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 5.5,
    w: 10,
    h: 0.125,
    fill: { color: COLORS.GOLD },
  });

  // Tarjeta central decorativa
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.7,
    y: 0.65,
    w: 8.6,
    h: 4.3,
    rectRadius: 0.25,
    fill: { color: COLORS.PINE_MID },
    line: { color: COLORS.GOLD, width: 2 },
  });

  // Etiqueta superior
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 3.1,
    y: 1.0,
    w: 3.8,
    h: 0.42,
    rectRadius: 0.2,
    fill: { color: COLORS.RED_CHRISTMAS },
    line: { color: COLORS.GOLD, width: 1 },
  });
  slide.addText('🎄 INTERCAMBIO FAMILIAR 2026', {
    x: 3.1,
    y: 1.0,
    w: 3.8,
    h: 0.42,
    fontSize: 12,
    bold: true,
    color: COLORS.GOLD_LIGHT,
    align: 'center',
    valign: 'middle',
    fontFace: 'Calibri',
  });

  // Título Principal
  slide.addText('Navidad Familiar', {
    x: 1.0,
    y: 1.6,
    w: 8.0,
    h: 0.9,
    fontSize: 44,
    bold: true,
    color: COLORS.WHITE,
    align: 'center',
    fontFace: 'Georgia',
  });

  // Subtítulo
  slide.addText(
    'Guía rápida para entrar a la plataforma, armar tu lista de deseos\ny descubrir a tu Amigo Secreto desde tu celular o computadora.',
    {
      x: 1.3,
      y: 2.55,
      w: 7.4,
      h: 0.85,
      fontSize: 16,
      color: COLORS.CREAM_CARD,
      align: 'center',
      fontFace: 'Calibri',
    }
  );

  // Caja con el enlace web editable
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 1.75,
    y: 3.65,
    w: 6.5,
    h: 0.85,
    rectRadius: 0.18,
    fill: { color: COLORS.PINE_DARK },
    line: { color: COLORS.GOLD, width: 1.5 },
  });
  slide.addText('🌐 ENLACE OFICIAL DE ACCESO (Clic o escanea desde tu celular):', {
    x: 1.85,
    y: 3.72,
    w: 6.3,
    h: 0.3,
    fontSize: 10.5,
    bold: true,
    color: COLORS.GOLD,
    align: 'center',
    fontFace: 'Calibri',
  });
  slide.addText('https://diegomonterocrc.github.io/intercambio-navidad/', {
    x: 1.85,
    y: 4.02,
    w: 6.3,
    h: 0.38,
    fontSize: 14,
    bold: true,
    color: COLORS.WHITE,
    align: 'center',
    fontFace: 'Calibri',
    hyperlink: {
      url: 'https://diegomonterocrc.github.io/intercambio-navidad/',
    },
  });
}

// =============================================================================
// DIAPOSITIVA 2: ¿CÓMO FUNCIONA EN 3 PASOS SENCILLOS?
// =============================================================================
{
  const slide = pptx.addSlide();
  slide.background = { color: COLORS.CREAM_BG };
  addTopFestiveBar(slide);

  slide.addText('¿Cómo funciona nuestra plataforma?', {
    x: 0.5,
    y: 0.45,
    w: 9.0,
    h: 0.55,
    fontSize: 28,
    bold: true,
    color: COLORS.PINE_DARK,
    fontFace: 'Georgia',
  });
  slide.addText(
    'Olvídate de correos, contraseñas difíciles o papelitos perdidos. Todo se hace en 3 pasos:',
    {
      x: 0.5,
      y: 1.0,
      w: 9.0,
      h: 0.35,
      fontSize: 14,
      color: COLORS.TEXT_MUTED,
      fontFace: 'Calibri',
    }
  );

  const steps = [
    {
      num: 'PASO 1',
      icon: '📱',
      title: 'Entra con tu Nombre y PIN',
      desc: 'Elige el evento familiar, toca tu nombre en la lista y crea tu PIN personal de 6 dígitos (como el desbloqueo de tu celular).',
      accent: COLORS.PINE_DARK,
    },
    {
      num: 'PASO 2',
      icon: '🎁',
      title: 'Crea tu Lista de Deseos',
      desc: 'Agrega 2 o 3 opciones de regalo que te gustaría recibir, con precio aproximado en colones (₡), foto, tienda o enlace.',
      accent: COLORS.RED_CHRISTMAS,
    },
    {
      num: 'PASO 3',
      icon: '🤫',
      title: 'Descubre a tu Amigo Secreto',
      desc: 'Cuando se realice el sorteo, entra con tu PIN, revela en secreto a quién te toca regalarle y consulta su lista de deseos.',
      accent: COLORS.PINE_DARK,
    },
  ];

  steps.forEach((st, idx) => {
    const xPos = 0.5 + idx * 3.1;

    slide.addShape(pptx.ShapeType.roundRect, {
      x: xPos,
      y: 1.6,
      w: 2.85,
      h: 3.25,
      rectRadius: 0.2,
      fill: { color: COLORS.WHITE },
      line: { color: COLORS.GOLD, width: 1.5 },
    });

    slide.addShape(pptx.ShapeType.roundRect, {
      x: xPos + 0.2,
      y: 1.8,
      w: 1.1,
      h: 0.35,
      rectRadius: 0.15,
      fill: { color: st.accent },
    });
    slide.addText(st.num, {
      x: xPos + 0.2,
      y: 1.8,
      w: 1.1,
      h: 0.35,
      fontSize: 10,
      bold: true,
      color: COLORS.GOLD_LIGHT,
      align: 'center',
      valign: 'middle',
      fontFace: 'Calibri',
    });

    slide.addText(st.icon, {
      x: xPos + 0.2,
      y: 2.25,
      w: 2.45,
      h: 0.55,
      fontSize: 28,
      fontFace: 'Segoe UI Emoji',
    });

    slide.addText(st.title, {
      x: xPos + 0.2,
      y: 2.85,
      w: 2.45,
      h: 0.55,
      fontSize: 16,
      bold: true,
      color: COLORS.PINE_DARK,
      fontFace: 'Calibri',
    });

    slide.addText(st.desc, {
      x: xPos + 0.2,
      y: 3.45,
      w: 2.45,
      h: 1.2,
      fontSize: 12.5,
      color: COLORS.TEXT_MUTED,
      valign: 'top',
      fontFace: 'Calibri',
    });
  });

  addFooter(slide, 2);
}

// =============================================================================
// DIAPOSITIVA 3: PASO 1 — TU PRIMER INGRESO CON PIN DE 6 DÍGITOS
// =============================================================================
{
  const slide = pptx.addSlide();
  slide.background = { color: COLORS.CREAM_BG };
  addTopFestiveBar(slide);

  slide.addText('Paso 1: ¿Cómo ingresar por primera vez?', {
    x: 0.5,
    y: 0.45,
    w: 9.0,
    h: 0.55,
    fontSize: 28,
    bold: true,
    color: COLORS.PINE_DARK,
    fontFace: 'Georgia',
  });

  // Columna izquierda con instrucciones claras
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.5,
    y: 1.2,
    w: 5.5,
    h: 3.7,
    rectRadius: 0.2,
    fill: { color: COLORS.WHITE },
    line: { color: COLORS.GOLD, width: 1.2 },
  });

  const bullets = [
    '1. Abre el enlace de Navidad Familiar en tu celular o compu.',
    '2. Toca el evento: "Amigo Secreto Navidad 2026".',
    '3. Busca y selecciona tu nombre en la lista de la familia.',
    '4. Como es tu primera vez, te pedirá CREAR un PIN de 6 números y luego CONFIRMARLO.',
    '5. ¡Guarda bien tu PIN! En tus próximos ingresos solo tendrás que digitar esos 6 números para entrar.',
  ];

  slide.addText(
    bullets.map((b) => ({
      text: b + '\n\n',
      options: { fontSize: 13.5, color: COLORS.TEXT_DARK },
    })),
    {
      x: 0.75,
      y: 1.45,
      w: 5.0,
      h: 3.2,
      valign: 'top',
      fontFace: 'Calibri',
    }
  );

  // Columna derecha simulando el teclado numérico del celular
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 6.3,
    y: 1.2,
    w: 3.2,
    h: 3.7,
    rectRadius: 0.25,
    fill: { color: COLORS.PINE_DARK },
    line: { color: COLORS.GOLD, width: 2 },
  });

  slide.addText('🔒 Teclado Tipo Celular', {
    x: 6.45,
    y: 1.45,
    w: 2.9,
    h: 0.35,
    fontSize: 15,
    bold: true,
    color: COLORS.GOLD_LIGHT,
    align: 'center',
    fontFace: 'Calibri',
  });

  slide.addText('●  ●  ●  ●  ○  ○', {
    x: 6.45,
    y: 1.9,
    w: 2.9,
    h: 0.4,
    fontSize: 18,
    bold: true,
    color: COLORS.GOLD,
    align: 'center',
    fontFace: 'Calibri',
  });

  slide.addText(
    '• Sin correos ni contraseñas.\n• Si olvidas tu PIN, pídele al Administrador del evento que te lo restablezca en 1 clic.\n• Al terminar, puedes tocar "Bloquear PIN" arriba a la derecha.',
    {
      x: 6.5,
      y: 2.45,
      w: 2.8,
      h: 2.2,
      fontSize: 12.5,
      color: COLORS.CREAM_CARD,
      valign: 'top',
      fontFace: 'Calibri',
    }
  );

  addFooter(slide, 3);
}

// =============================================================================
// DIAPOSITIVA 4: PASO 2 — TU LISTA DE DESEOS Y PRIVACIDAD
// =============================================================================
{
  const slide = pptx.addSlide();
  slide.background = { color: COLORS.CREAM_BG };
  addTopFestiveBar(slide);

  slide.addText('Paso 2: Arma tu Lista de Deseos (en Colones ₡)', {
    x: 0.5,
    y: 0.45,
    w: 9.0,
    h: 0.55,
    fontSize: 28,
    bold: true,
    color: COLORS.PINE_DARK,
    fontFace: 'Georgia',
  });

  // Tarjeta izquierda: Qué incluir en tus regalos
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.5,
    y: 1.2,
    w: 4.35,
    h: 3.7,
    rectRadius: 0.2,
    fill: { color: COLORS.WHITE },
    line: { color: COLORS.GOLD, width: 1.2 },
  });

  slide.addText('🎁 ¿Qué poner en cada opción?', {
    x: 0.75,
    y: 1.4,
    w: 3.85,
    h: 0.4,
    fontSize: 16,
    bold: true,
    color: COLORS.RED_CHRISTMAS,
    fontFace: 'Calibri',
  });

  slide.addText(
    '• Nombre del regalo (Obligatorio).\n\n• Precio aproximado en Colones (₡).\n\n• Prioridad: Alta ★, Media o Baja.\n\n• Tienda donde se consigue (Ej: Cemaco, Simán, Unimart, Universal...).\n\n• Foto o link de referencia + talla, color o detalles útiles.',
    {
      x: 0.75,
      y: 1.9,
      w: 3.85,
      h: 2.8,
      fontSize: 13,
      color: COLORS.TEXT_DARK,
      valign: 'top',
      fontFace: 'Calibri',
    }
  );

  // Tarjeta derecha: Interruptor de privacidad
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 5.15,
    y: 1.2,
    w: 4.35,
    h: 3.7,
    rectRadius: 0.2,
    fill: { color: COLORS.CREAM_CARD },
    line: { color: COLORS.GOLD, width: 1.5 },
  });

  slide.addText('🛡️ Tú decides quién ve tu lista', {
    x: 5.4,
    y: 1.4,
    w: 3.85,
    h: 0.4,
    fontSize: 16,
    bold: true,
    color: COLORS.PINE_DARK,
    fontFace: 'Calibri',
  });

  slide.addText(
    'En tu panel encontrarás la casilla:\n"Permitir que todos los participantes vean mi lista de deseos"\n\n• Si la dejas DESACTIVADA (Privada):\nSolo tú, la persona que te salga en el sorteo y los administradores podrán ver tus deseos.\n\n• Si la ACTIVAS (Pública al grupo):\nToda la familia podrá ver tus ideas de regalo, pero nadie podrá borrarlas ni modificarlas.',
    {
      x: 5.4,
      y: 1.9,
      w: 3.85,
      h: 2.8,
      fontSize: 12.5,
      color: COLORS.TEXT_DARK,
      valign: 'top',
      fontFace: 'Calibri',
    }
  );

  addFooter(slide, 4);
}

// =============================================================================
// DIAPOSITIVA 5: FECHAS, PRESUPUESTO Y REGLAS DEL SORTEO (100% EDITABLE)
// =============================================================================
{
  const slide = pptx.addSlide();
  slide.background = { color: COLORS.CREAM_BG };
  addTopFestiveBar(slide);

  slide.addText('Datos Importantes de Nuestro Intercambio', {
    x: 0.5,
    y: 0.45,
    w: 9.0,
    h: 0.55,
    fontSize: 28,
    bold: true,
    color: COLORS.PINE_DARK,
    fontFace: 'Georgia',
  });
  slide.addText(
    '(Puedes editar estos datos directamente aquí según lo acordado en familia)',
    {
      x: 0.5,
      y: 0.98,
      w: 9.0,
      h: 0.3,
      fontSize: 12,
      italic: true,
      color: COLORS.TEXT_MUTED,
      fontFace: 'Calibri',
    }
  );

  const infoCards = [
    {
      label: '💰 PRESUPUESTO SUGERIDO',
      value: '₡25 000 CRC',
      note: 'Monto mínimo o recomendado por regalo',
      bg: COLORS.PINE_DARK,
      fg: COLORS.GOLD_LIGHT,
    },
    {
      label: '📅 FECHA LÍMITE PARA TU LISTA',
      value: '20 de Diciembre 2026',
      note: 'Último día para subir tus opciones de regalo',
      bg: COLORS.RED_CHRISTMAS,
      fg: COLORS.WHITE,
    },
    {
      label: '🎄 DÍA DE LA ENTREGA',
      value: '24 de Diciembre 2026',
      note: 'Nochebuena en reunión familiar',
      bg: COLORS.PINE_DARK,
      fg: COLORS.GOLD_LIGHT,
    },
    {
      label: '🤫 REGLA DE ORO DEL SORTEO',
      value: '100% Secreto',
      note: 'Al tocar "Revelar nombre", cuida que nadie mire tu pantalla',
      bg: COLORS.CREAM_CARD,
      fg: COLORS.PINE_DARK,
    },
  ];

  infoCards.forEach((c, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const xPos = 0.5 + col * 4.65;
    const yPos = 1.45 + row * 1.75;

    slide.addShape(pptx.ShapeType.roundRect, {
      x: xPos,
      y: yPos,
      w: 4.35,
      h: 1.5,
      rectRadius: 0.18,
      fill: { color: c.bg },
      line: { color: COLORS.GOLD, width: 1.5 },
    });

    slide.addText(c.label, {
      x: xPos + 0.25,
      y: yPos + 0.18,
      w: 3.85,
      h: 0.3,
      fontSize: 11,
      bold: true,
      color: c.bg === COLORS.CREAM_CARD ? COLORS.RED_CHRISTMAS : COLORS.GOLD,
      fontFace: 'Calibri',
    });

    slide.addText(c.value, {
      x: xPos + 0.25,
      y: yPos + 0.5,
      w: 3.85,
      h: 0.48,
      fontSize: 22,
      bold: true,
      color: c.fg,
      fontFace: 'Georgia',
    });

    slide.addText(c.note, {
      x: xPos + 0.25,
      y: yPos + 1.02,
      w: 3.85,
      h: 0.32,
      fontSize: 11.5,
      color: c.bg === COLORS.CREAM_CARD ? COLORS.TEXT_MUTED : COLORS.CREAM_CARD,
      fontFace: 'Calibri',
    });
  });

  addFooter(slide, 5);
}

await pptx.writeFile({
  fileName: 'Presentacion_Navidad_Familiar_2026.pptx',
});
console.log('PPTX_CREATED_OK');
