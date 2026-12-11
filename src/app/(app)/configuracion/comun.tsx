import Box from "@mui/material/Box";

export const NOMBRE_ROL = { ADMIN: "Administrador", MEDICO: "Médico", RECEPCION: "Recepción" };

export function Logo({ src }: { src: string }) {
  return (
    <Box component="img" src={src} alt="Logo actual" sx={{ height: 56, width: "auto", alignSelf: "flex-start", borderRadius: 1, border: 1, borderColor: "divider" }} />
  );
}

// The navbar, sidebar and theme read the brand from the session, so brand changes need a reload to show.
export const recargarTodo = () => window.location.reload();
