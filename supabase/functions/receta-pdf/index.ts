// Genera el PDF de una receta (RecetaPdf.generar del backend Java) y lo guarda en Storage.
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage } from "npm:pdf-lib@1.17.1";
import { admin, conUsuario, ErrorHttp, servir, zona } from "../_shared/mod.ts";

const TINTA = rgb(0.07, 0.13, 0.145), GRIS = rgb(0.35, 0.42, 0.43), LINEA = rgb(0.8, 0.84, 0.83), SUAVE = rgb(0.945, 0.96, 0.957);

const color = (hex: string | null, def: [number, number, number]) => {
  const m = hex?.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  return m ? rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255) : rgb(...def);
};

servir(async (req) => {
  const { sb, usuario } = await conUsuario(req);
  const { recetaId } = await req.json();
  // RLS: solo personal clínico de la franquicia ve la receta.
  const { data: r } = await sb.from("receta").select("id, franquicia_id, fecha, indicaciones, consulta:consulta_id(medico_id, paciente_id)").eq("id", recetaId).maybeSingle();
  if (!r) throw new ErrorHttp(404, "Receta no encontrada");
  const consulta = r.consulta as unknown as { medico_id: string; paciente_id: number };
  if (consulta.medico_id !== usuario.id) throw new ErrorHttp(403, "Solo el médico que atendió la consulta puede recetar");

  const db = admin();
  const { data: d, error } = await db.from("receta").select(`
      id, fecha, estado, indicaciones, franquicia_id,
      items:receta_item(medicamento, dosis, frecuencia, duracion, id),
      consulta:consulta_id(paciente_id, medico:medico_id(id, nombre, especialidad, numero_registro, firma_key, sello_key),
        consultorio:consultorio_id(nombre, direccion, telefono, whatsapp, logo_key, color, color_secundario),
        paciente:paciente_id(nombres, apellidos, fecha_nacimiento)),
      franquicia:franquicia_id(nombre, logo_key, color, color_secundario)`).eq("id", recetaId).single();
  if (error) throw new ErrorHttp(500, error.message);

  type Obj = Record<string, string | null>;
  const c = d.consulta as unknown as { paciente_id: number; medico: Obj; consultorio: Obj; paciente: Obj };
  const f = d.franquicia as unknown as Obj;
  const { data: m } = await db.from("membresia").select("firma_key, sello_key").eq("usuario_id", c.medico.id).eq("franquicia_id", d.franquicia_id).maybeSingle();
  const firmaKey = m?.firma_key ?? c.medico.firma_key, selloKey = m?.sello_key ?? c.medico.sello_key;
  const logoKey = c.consultorio.logo_key ?? f.logo_key;
  const primario = color(c.consultorio.color ?? f.color, [0.043, 0.43, 0.41]);
  const secundario = color(c.consultorio.color_secundario ?? f.color_secundario, [0.06, 0.165, 0.18]);

  const pdf = await PDFDocument.create();
  const N = await pdf.embedFont(StandardFonts.Helvetica), B = await pdf.embedFont(StandardFonts.HelveticaBold);
  const RP = await pdf.embedFont(StandardFonts.TimesRomanBoldItalic);
  const W = 419.53, H = 595.28, MX = 34, ANCHO = W - 2 * MX;
  const imagen = async (key: string | null): Promise<PDFImage | null> => {
    if (!key) return null;
    try { // una imagen ilegible no debe impedir emitir la receta
      const { data } = await db.storage.from("archivos").download(key);
      const bytes = new Uint8Array(await data!.arrayBuffer());
      return bytes[0] === 0x89 ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    } catch { return null; }
  };
  const fecha = new Date(d.fecha);
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es", { timeZone: zona(), ...o }).format(fecha);
  const fechaCorta = fmt({ day: "2-digit", month: "2-digit", year: "numeric" });
  const folio = String(d.id).padStart(6, "0");
  const unir = (...p: (string | null | undefined)[]) => p.filter((x) => x && x.trim()).join("   ");
  const partir = (t: string, fuente: PDFFont, tam: number, ancho: number) => {
    const lineas: string[] = [];
    for (const parrafo of t.split(/\r?\n/)) {
      let linea = "";
      for (const palabra of parrafo.split(" ")) {
        const prueba = linea ? `${linea} ${palabra}` : palabra;
        if (fuente.widthOfTextAtSize(prueba, tam) > ancho && linea) { lineas.push(linea); linea = palabra; } else linea = prueba;
      }
      lineas.push(linea);
    }
    return lineas;
  };
  const saneado = (s: string) => s.replace(/[^\x20-\x7E\xA0-\xFF—•]/g, "?"); // WinAnsi

  let pagina = pdf.addPage([W, H]);
  const pie = (p: typeof pagina) => {
    p.drawLine({ start: { x: MX, y: 46 }, end: { x: W - MX, y: 46 }, thickness: 0.5, color: LINEA });
    const l1 = saneado(unir(c.consultorio.nombre, c.consultorio.direccion, c.consultorio.telefono && `Tel. ${c.consultorio.telefono}`));
    const l2 = `Receta n.º ${folio} emitida el ${fechaCorta}. No se automedique: siga la dosis y la duración indicadas.`;
    for (const [i, l] of [l1, l2].entries()) p.drawText(saneado(l), { x: (W - N.widthOfTextAtSize(saneado(l), 7)) / 2, y: 36 - i * 10, size: 7, font: N, color: GRIS });
  };
  let y = H - 30;
  const nueva = () => { pie(pagina); pagina = pdf.addPage([W, H]); y = H - 30; };
  const sitio = (alto: number) => { if (y - alto < 60) nueva(); };

  // cabecera: logo, consultorio, folio
  const logo = await imagen(logoKey);
  if (logo) { const e = logo.scaleToFit(60, 60); pagina.drawImage(logo, { x: MX, y: y - e.height, ...e }); }
  const x0 = MX + 78;
  pagina.drawText(saneado(c.consultorio.nombre!), { x: x0, y: y - 14, size: 15, font: B, color: primario });
  let yy = y - 26;
  if (f.nombre!.toLowerCase() !== c.consultorio.nombre!.toLowerCase()) { pagina.drawText(saneado(f.nombre!), { x: x0, y: yy, size: 9, font: N, color: GRIS }); yy -= 10; }
  for (const l of [c.consultorio.direccion ?? "", unir(c.consultorio.telefono && `Tel. ${c.consultorio.telefono}`, c.consultorio.whatsapp && `WhatsApp ${c.consultorio.whatsapp}`)]) {
    if (l) { pagina.drawText(saneado(l), { x: x0, y: yy, size: 7.5, font: N, color: GRIS }); yy -= 9; }
  }
  const der = (t: string, fuente: PDFFont, tam: number, yp: number, col = TINTA) =>
    pagina.drawText(t, { x: W - MX - fuente.widthOfTextAtSize(t, tam), y: yp, size: tam, font: fuente, color: col });
  der("Receta médica", B, 8.5, y - 10, secundario); der(`N.º ${folio}`, B, 13, y - 26); der(fechaCorta, N, 8.5, y - 38, GRIS);
  y -= 70;
  pagina.drawRectangle({ x: MX, y, width: ANCHO / 5, height: 3.5, color: primario });
  pagina.drawRectangle({ x: MX + ANCHO / 5, y, width: ANCHO * 4 / 5, height: 3.5, color: secundario });
  y -= 22;

  // paciente
  const nac = c.paciente.fecha_nacimiento ? new Date(c.paciente.fecha_nacimiento as string) : null;
  const edad = nac ? `${Math.floor((fecha.getTime() - nac.getTime()) / 31557600000)} años` : "—";
  const cols: [string, string, number][] = [["Paciente", `${c.paciente.nombres} ${c.paciente.apellidos}`, ANCHO * 0.52], ["Edad", edad, ANCHO * 0.2], ["Fecha", fechaCorta, ANCHO * 0.28]];
  let xp = MX;
  for (const [et, val, w] of cols) {
    pagina.drawRectangle({ x: xp, y: y - 30, width: w, height: 30, color: SUAVE });
    pagina.drawText(et, { x: xp + 8, y: y - 10, size: 7.5, font: N, color: GRIS });
    pagina.drawText(saneado(val), { x: xp + 8, y: y - 23, size: 10.5, font: B, color: TINTA });
    xp += w;
  }
  y -= 54;

  // Rp.
  pagina.drawText("Rp.", { x: MX, y, size: 22, font: RP, color: primario });
  y -= 20;
  let n = 1;
  const items = [...(d.items as { medicamento: string; dosis: string | null; frecuencia: string | null; duracion: string | null; id: number }[])].sort((a, b) => a.id - b.id);
  for (const it of items) {
    sitio(40);
    pagina.drawText(`${n++}.`, { x: MX, y, size: 11, font: B, color: primario });
    pagina.drawText(saneado(it.medicamento), { x: MX + 22, y, size: 11, font: B, color: TINTA });
    y -= 13;
    let xx = MX + 22;
    for (const [et, v] of [["Dosis", it.dosis], ["Frecuencia", it.frecuencia], ["Duración", it.duracion]] as const) {
      if (!v?.trim()) continue;
      pagina.drawText(et, { x: xx, y, size: 8, font: N, color: GRIS }); xx += N.widthOfTextAtSize(et, 8) + 5;
      pagina.drawText(saneado(v), { x: xx, y, size: 9.5, font: N, color: TINTA }); xx += N.widthOfTextAtSize(saneado(v), 9.5) + 16;
    }
    y -= 8;
    pagina.drawLine({ start: { x: MX, y }, end: { x: W - MX, y }, thickness: 0.5, color: LINEA });
    y -= 12;
  }

  if (d.indicaciones?.trim()) {
    const lineas = partir(saneado(d.indicaciones), N, 9.5, ANCHO - 20);
    sitio(26 + lineas.length * 12);
    const alto = 22 + lineas.length * 12;
    pagina.drawRectangle({ x: MX, y: y - alto, width: ANCHO, height: alto, color: SUAVE });
    pagina.drawRectangle({ x: MX, y: y - alto, width: 2.5, height: alto, color: primario });
    pagina.drawText("Indicaciones", { x: MX + 10, y: y - 12, size: 8.5, font: B, color: secundario });
    lineas.forEach((l, i) => pagina.drawText(l, { x: MX + 10, y: y - 25 - i * 12, size: 9.5, font: N, color: TINTA }));
    y -= alto + 10;
  }

  // firma y sello sobre los datos del médico
  sitio(110);
  y -= 20;
  const bloque = ANCHO * 0.52, bx = W - MX - bloque;
  const imgs = (await Promise.all([imagen(firmaKey), imagen(selloKey)])).filter((i): i is PDFImage => !!i);
  imgs.forEach((im, i) => {
    const e = im.scaleToFit(imgs.length > 1 ? bloque / 2 - 6 : 90, 44);
    pagina.drawImage(im, { x: bx + (bloque / imgs.length) * (i + 0.5) - e.width / 2, y: y - 44 + 2, ...e });
  });
  y -= 46;
  pagina.drawLine({ start: { x: bx, y }, end: { x: W - MX, y }, thickness: 0.8, color: TINTA });
  const centro = (t: string, fuente: PDFFont, tam: number, col = TINTA) => {
    y -= tam + 3; pagina.drawText(t, { x: bx + (bloque - fuente.widthOfTextAtSize(t, tam)) / 2, y, size: tam, font: fuente, color: col });
  };
  centro(saneado(c.medico.nombre!), B, 10);
  if (c.medico.especialidad?.trim()) centro(saneado(c.medico.especialidad), N, 8.5, GRIS);
  if (c.medico.numero_registro?.trim()) centro(saneado(`Registro profesional ${c.medico.numero_registro}`), N, 8.5, GRIS);
  pie(pagina);

  const key = `franquicias/${d.franquicia_id}/pacientes/${c.paciente_id}/recetas/${d.id}.pdf`;
  const { error: e1 } = await db.storage.from("archivos").upload(key, await pdf.save(), { upsert: true, contentType: "application/pdf" });
  if (e1) throw new ErrorHttp(500, e1.message);
  await db.from("receta").update({ pdf_key: key }).eq("id", d.id);
  return { pdfKey: key };
});
