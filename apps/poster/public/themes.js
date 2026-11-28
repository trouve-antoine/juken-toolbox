// Add a registry entry and a matching CSS file to introduce a new theme.
export const themes = [
  { id: 'simple', label: 'Simple' },
  { id: 'colorful', label: 'Colorful', posterOrnament: 'colorful-plum.webp' },
  { id: 'ukiyo-e', label: 'Ukiyo-e', posterOrnament: 'ukiyo-e-pine.webp' },
];

export function selectedTheme(params) {
  return themes.find(({ id }) => id === params.get('theme'))?.id ?? 'simple';
}

export async function addPosterOrnaments(pages, theme) {
  const asset = themes.find(({ id }) => id === theme)?.posterOrnament;
  if (!asset) return;

  const ornament = document.createElement('img');
  ornament.className = 'poster-ornament';
  ornament.alt = '';
  const sheets = pages.querySelectorAll('.sheet');
  for (const sheet of sheets) {
    const image = ornament.cloneNode();
    image.src = `/themes/${asset}`;
    sheet.prepend(image);
  }

  // Wait for the shared image before the dedicated print document opens its dialog.
  await pages.querySelector('.poster-ornament')?.decode().catch(() => {});
}

export function applyTheme(theme) {
  if (theme === 'simple') return Promise.resolve();

  return new Promise((resolve, reject) => {
    const stylesheet = document.querySelector('#theme-style');
    stylesheet.onload = resolve;
    stylesheet.onerror = () => reject(new Error('Could not load the theme. Please reload.'));
    stylesheet.href = `/themes/${theme}.css`;
  });
}
