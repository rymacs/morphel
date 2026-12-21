/** The one element `html` describes, inside a parent so it can be replaced. */
export function mount(html: string): Element {
  const parent = document.createElement('div');
  parent.innerHTML = html;
  const element = parent.firstElementChild;
  if (!element) throw new Error(`No element in ${html}`);
  return element;
}
