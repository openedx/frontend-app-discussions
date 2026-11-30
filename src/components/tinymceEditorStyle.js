/*
 * The app's own styles for the content inside the TinyMCE editor.
 *
 * The editor renders in an iframe with its own document, so the app's
 * stylesheet (style.scss) does not reach it. TinyMCEEditor passes this string
 * to the editor through `content_style`, after TinyMCE's own content CSS.
 *
 * These are the rules from the legacy stylesheet that could match inside that
 * iframe, whose body has the classes `mce-content-body m-2 text-editor` and
 * holds the HTML the user writes. Note that media queries here are evaluated
 * against the iframe's width, not the window's. Keep this in sync with the
 * corresponding rules in style.scss when changing how posts look.
 */
const tinymceEditorStyle = `
body {
  font-size: 14px;
}

.text-editor img {
  height: auto;
  max-width: 100%;
}

code {
  text-wrap: initial !important;
  word-break: break-word !important;
}

th, td {
  padding: 0.4rem;
  white-space: nowrap;
}

@media only screen and (max-width: 768px) {
  body {
    font-size: 12px;
  }
}

@media only screen and (max-width: 366px) {
  body {
    font-size: 10px;
  }
}
`;

export default tinymceEditorStyle;
