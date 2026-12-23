/**
 * 文档页宿主的示例自定义元素：`customElements.define` 生命周期 + 派发自定义事件。
 * 真实项目由宿主自己注册元素，Vamis 只负责 web-component 渲染与事件接线。
 */
export function installDemoElements(): void {
  if (typeof customElements === 'undefined' || customElements.get('vamis-doc-probe')) return
  class VamisDocProbe extends HTMLElement {
    connectedCallback() {
      const prefix = this.getAttribute('prefix') || 'Vamis'
      const shadow = this.shadowRoot || this.attachShadow({ mode: 'open' })
      const box = document.createElement('span')
      box.style.cssText =
        'display:inline-flex;align-items:center;gap:8px;border:1px solid #dee2e6;border-radius:4px;padding:4px 10px;font-size:14px;line-height:22px;'
      const label = document.createElement('span')
      label.textContent = `${prefix}: 已连接`
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = '选择'
      button.style.cssText =
        'cursor:pointer;color:#2468f2;text-decoration:underline;background:none;border:0;padding:0;font:inherit;'
      button.addEventListener('click', () => {
        const detail = { value: `${prefix}-clicked` }
        this.dispatchEvent(new CustomEvent('change', { detail }))
        this.dispatchEvent(new CustomEvent('pick', { detail }))
      })
      box.append(label, button)
      shadow.replaceChildren(box)
    }

    disconnectedCallback() {
      this.shadowRoot?.replaceChildren()
    }
  }
  customElements.define('vamis-doc-probe', VamisDocProbe)
}
