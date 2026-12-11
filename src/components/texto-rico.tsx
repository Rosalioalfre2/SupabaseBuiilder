"use client";

import FormatBoldIcon from "@mui/icons-material/FormatBold";
import FormatItalicIcon from "@mui/icons-material/FormatItalic";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import FormatListNumberedIcon from "@mui/icons-material/FormatListNumbered";
import Box from "@mui/material/Box";
import FormHelperText from "@mui/material/FormHelperText";
import FormLabel from "@mui/material/FormLabel";
import ToggleButton from "@mui/material/ToggleButton";
import Tooltip from "@mui/material/Tooltip";
import DOMPurify from "dompurify";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useId } from "react";
import { useController } from "react-hook-form";

const estilosDeContenido = {
  "& p": { m: 0 },
  "& p + p, & ul, & ol": { mt: 1, mb: 0 },
  "& ul, & ol": { pl: 3 },
};

/**
 * Rich-text field of the enclosing Formulario (bold, italic, lists). The form value is HTML;
 * the server sanitizes it on save, which is what makes showing it with TextoRico safe.
 */
export function CampoTextoRico({ etiqueta, name }: { etiqueta: string; name: string }) {
  const id = useId();
  const { field, fieldState } = useController({ name });
  const editor = useEditor({
    extensions: [StarterKit],
    content: field.value ?? "",
    // Rendered after mount: the editor's DOM cannot be produced during server rendering.
    immediatelyRender: false,
    editorProps: { attributes: { "aria-labelledby": id, role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor }) => field.onChange(editor.isEmpty ? "" : editor.getHTML()),
    onBlur: field.onBlur,
  });
  const activo = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: !!editor?.isActive("bold"),
      italic: !!editor?.isActive("italic"),
      bulletList: !!editor?.isActive("bulletList"),
      orderedList: !!editor?.isActive("orderedList"),
    }),
  });
  const botones = [
    { clave: "bold", titulo: "Negrita", icono: <FormatBoldIcon fontSize="small" />, accion: () => editor?.chain().focus().toggleBold().run() },
    { clave: "italic", titulo: "Cursiva", icono: <FormatItalicIcon fontSize="small" />, accion: () => editor?.chain().focus().toggleItalic().run() },
    { clave: "bulletList", titulo: "Lista", icono: <FormatListBulletedIcon fontSize="small" />, accion: () => editor?.chain().focus().toggleBulletList().run() },
    { clave: "orderedList", titulo: "Lista numerada", icono: <FormatListNumberedIcon fontSize="small" />, accion: () => editor?.chain().focus().toggleOrderedList().run() },
  ] as const;
  return (
    <Box>
      <FormLabel id={id} error={!!fieldState.error} sx={{ display: "block", mb: 0.5, fontSize: 13 }}>
        {etiqueta}
      </FormLabel>
      <Box
        sx={{
          border: 1,
          borderColor: fieldState.error ? "error.main" : "rgba(var(--mui-palette-text-secondaryChannel) / 0.6)",
          borderRadius: 2,
          bgcolor: "background.paper",
          "&:focus-within": { borderColor: "primary.main", outline: "1px solid", outlineColor: "primary.main" },
        }}
      >
        <Box sx={{ display: "flex", gap: 0.5, p: 0.5, borderBottom: 1, borderColor: "divider" }}>
          {botones.map((b) => (
            <Tooltip key={b.clave} title={b.titulo}>
              <ToggleButton size="small" value={b.clave} selected={!!activo?.[b.clave]} onChange={b.accion} aria-label={b.titulo} sx={{ border: 0 }}>
                {b.icono}
              </ToggleButton>
            </Tooltip>
          ))}
        </Box>
        <Box sx={{ px: 1.5, py: 1, "& .tiptap": { minHeight: 96, outline: "none", ...estilosDeContenido } }}>
          <EditorContent editor={editor} />
        </Box>
      </Box>
      {fieldState.error && <FormHelperText error>{fieldState.error.message}</FormHelperText>}
    </Box>
  );
}

// Spring limpiaba las notas con Jsoup al guardar; ahora cualquier cliente puede escribir en la tabla,
// así que se limpia al mostrar, con la misma lista básica de etiquetas.
const ETIQUETAS = ["p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "blockquote", "h1", "h2", "h3", "code", "pre"];

/** Shows HTML written with CampoTextoRico. */
export function TextoRico({ html }: { html: string }) {
  const limpio = DOMPurify.sanitize(html, { ALLOWED_TAGS: ETIQUETAS, ALLOWED_ATTR: [] });
  return <Box sx={{ typography: "body2", whiteSpace: "pre-wrap", ...estilosDeContenido }} dangerouslySetInnerHTML={{ __html: limpio }} />;
}
