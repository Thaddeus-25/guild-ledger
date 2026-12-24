// Makes the browser download some text as a file. `type` tells the
// browser what kind of file it is (its "MIME type").
export function downloadText(filename: string, text: string, type = "application/json"): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);

  // A temporary invisible link that we "click" for the user.
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url); // free the memory
}
