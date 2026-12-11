"use client";

import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { AccionesFila, BotonNuevo, ImagenSubible, useAccionConfirmada, useModal } from "@/components/crud";
import { FILTRO_ESTADO, useFiltros } from "@/components/filtros";
import { Campo, Casilla, Casillas, Formulario, Modal, Selector } from "@/components/formulario";
import { Cabecera, Fallo, Rejilla, Tabla } from "@/components/ui";
import { api, useDatos } from "@/lib/api";
import { esquemas } from "@/lib/esquemas";
import type { Consultorio, Miembro } from "@/lib/tipos";
import { NOMBRE_ROL } from "../comun";

const ROLES = (
  <>
    <option value="MEDICO">Médico</option>
    <option value="RECEPCION">Recepción</option>
    <option value="ADMIN">Administrador</option>
  </>
);

export default function Usuarios() {
  const { datos: consultorios } = useDatos<Consultorio[]>("/config/consultorios");
  const { datos, error, cargando, recargar } = useDatos<Miembro[]>("/config/usuarios");
  const { nuevo, editado, abrirNuevo, editar, cerrar } = useModal<Miembro>();
  const { ejecutar: eliminar, enCurso } = useAccionConfirmada(recargar);
  const lista = consultorios ?? [];
  const { filtradas, barra, activos } = useFiltros(datos, {
    buscar: "Buscar por nombre o correo",
    texto: (m) => `${m.nombre} ${m.email}`,
    filtros: [
      { clave: "rol", etiqueta: "Rol", opciones: Object.entries(NOMBRE_ROL).map(([valor, texto]) => ({ valor, texto })), coincide: (m, v) => m.rol === v },
      {
        clave: "consultorio",
        etiqueta: "Consultorio",
        opciones: lista.map((c) => ({ valor: String(c.id), texto: c.nombre })),
        coincide: (m, v) => m.consultorioIds.includes(Number(v)),
      },
      { clave: "acceso", etiqueta: "Acceso", opciones: FILTRO_ESTADO("Con acceso", "Sin acceso"), coincide: (m, v) => m.activo === (v === "si") },
      {
        clave: "firma",
        etiqueta: "Firma y sello",
        opciones: [{ valor: "completa", texto: "Con firma y sello" }, { valor: "falta", texto: "Le falta alguno" }],
        coincide: (m, v) => m.rol !== "RECEPCION" && (m.tieneFirma && m.tieneSello) === (v === "completa"),
      },
    ],
  });
  const asignables = <Casillas etiqueta="Consultorios donde atiende" name="consultorioIds" opciones={lista} vacio="Crea primero un consultorio." />;
  return (
    <Stack spacing={3}>
      <Cabecera titulo="Usuarios y doctores" descripcion="Administradores, médicos y recepción de esta franquicia, y en qué consultorios atiende cada uno.">
        <BotonNuevo onClick={abrirNuevo}>Nuevo usuario</BotonNuevo>
      </Cabecera>
      <Fallo>{error}</Fallo>
      {barra}
      <Tabla
        cabeceras={["Nombre", "Correo", "Rol", "Consultorios", "Firma y sello", "Acciones"]}
        cargando={cargando && "Cargando usuarios…"}
        vacio={filtradas.length === 0 && (activos ? "Nadie coincide con los filtros." : "Aún no hay usuarios.")}
      >
        {filtradas.map((m) => (
          <TableRow key={m.id} hover>
            <TableCell sx={{ fontWeight: 600 }}>{m.nombre}</TableCell>
            <TableCell>{m.email}</TableCell>
            <TableCell>
              <Chip
                size="small"
                variant={m.activo ? "filled" : "outlined"}
                color={m.activo && m.rol === "ADMIN" ? "primary" : "default"}
                label={m.activo ? NOMBRE_ROL[m.rol] : "Sin acceso"}
              />
            </TableCell>
            <TableCell>
              {lista.filter((c) => m.consultorioIds.includes(c.id)).map((c) => c.nombre).join(", ") || (m.rol === "ADMIN" ? "Todos (no atiende)" : "Ninguno")}
            </TableCell>
            <TableCell sx={{ color: m.tieneFirma && m.tieneSello ? undefined : "text.secondary" }}>
              {m.rol === "RECEPCION" ? "—" : [m.tieneFirma && "Firma", m.tieneSello && "Sello"].filter(Boolean).join(" y ") || "Sin firma ni sello"}
            </TableCell>
            <AccionesFila
              alEditar={() => editar(m)}
              eliminando={enCurso === `/config/usuarios/${m.id}`}
              alEliminar={() => eliminar(`/config/usuarios/${m.id}`, `¿Quitar a ${m.nombre} de esta franquicia?`, { verbo: "Quitar", exito: "Usuario quitado" })}
            />
          </TableRow>
        ))}
      </Tabla>

      <Modal abierto={nuevo} titulo="Nuevo usuario" cerrar={cerrar}>
        <Formulario
          esquema={esquemas.miembroNuevo}
          valores={{ email: "", nombre: "", rol: "MEDICO", password: "", consultorioIds: [] }}
          etiqueta="Dar acceso"
          exito="Usuario autorizado"
          alCancelar={cerrar}
          accion={(v) => api("/config/usuarios", { json: v }).then(recargar).then(cerrar)}
        >
          <Typography variant="body2" color="text.secondary">
            Si la persona ya tiene cuenta (por ejemplo, se registró con Google) solo se le da acceso. Si no, se crea y podrá
            entrar con Google usando ese correo, o con la contraseña inicial.
          </Typography>
          <Rejilla>
            <Campo etiqueta="Correo" name="email" type="email" required />
            <Campo etiqueta="Nombre" name="nombre" />
            <Selector etiqueta="Rol" name="rol">
              {ROLES}
            </Selector>
            <Campo etiqueta="Contraseña inicial (opcional)" name="password" type="password" autoComplete="new-password" />
          </Rejilla>
          {asignables}
        </Formulario>
      </Modal>

      <Modal abierto={!!editado} titulo={`Editar a ${editado?.nombre ?? ""}`} cerrar={() => { cerrar(); recargar(); }}>
        {editado && (
          <Formulario
            esquema={esquemas.miembroEditado}
            valores={{ rol: editado.rol, activo: editado.activo, consultorioIds: editado.consultorioIds }}
            exito="Acceso actualizado"
            alCancelar={cerrar}
            accion={(v) => api(`/config/usuarios/${editado.id}`, { method: "PUT", json: v }).then(recargar).then(cerrar)}
          >
            <Rejilla>
              <Selector etiqueta="Rol" name="rol">
                {ROLES}
              </Selector>
              <Casilla etiqueta="Con acceso" name="activo" />
            </Rejilla>
            {asignables}
          </Formulario>
        )}
        {editado && editado.rol !== "RECEPCION" && (
          <Stack spacing={2} sx={{ mt: 3 }}>
            <Divider />
            <Typography variant="body2" color="text.secondary">
              Firma y sello aparecen en las recetas que este doctor emita en esta franquicia. Se guardan al subirlos.
            </Typography>
            <Rejilla>
              <ImagenSubible titulo="Firma" ruta={`/config/usuarios/${editado.id}/firma`} tiene={editado.tieneFirma} dibujable />
              <ImagenSubible titulo="Sello" ruta={`/config/usuarios/${editado.id}/sello`} tiene={editado.tieneSello} />
            </Rejilla>
          </Stack>
        )}
      </Modal>
    </Stack>
  );
}
