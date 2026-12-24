export async function downloadExcel(url, token, filename) {
  const response=await fetch(url,{headers:{Authorization:`Bearer ${token}`}});
  if (!response.ok) {
    const body=await response.json().catch(() => ({}));
    throw new Error(body.error || 'Không xuất được tệp Excel');
  }
  const blob=await response.blob();
  const objectUrl=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=objectUrl;
  link.download=filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl),60000);
}
