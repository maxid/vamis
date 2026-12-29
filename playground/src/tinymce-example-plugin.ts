let registered = false

/** 文档示例用 TinyMCE 扩展插件（对齐 Amis Playground 的 example 插件）。 */
export async function loadTinymcePlugin(tinymce: any) {
  if (registered || !tinymce?.PluginManager) return
  registered = true
  tinymce.PluginManager.add('example', function (editor: any) {
    const openDialog = () =>
      editor.windowManager.open({
        title: 'Example plugin',
        body: {
          type: 'panel',
          items: [{ type: 'input', name: 'title', label: 'Title' }],
        },
        buttons: [
          { type: 'cancel', text: 'Close' },
          { type: 'submit', text: 'Save', primary: true },
        ],
        onSubmit: (api: any) => {
          const data = api.getData()
          editor.insertContent('Title: ' + data.title)
          api.close()
        },
      })
    editor.ui.registry.addButton('example', {
      text: 'My button',
      onAction: openDialog,
    })
    editor.ui.registry.addMenuItem('example', {
      text: 'Example plugin',
      onAction: openDialog,
    })
    return {
      getMetadata: () => ({
        name: 'Example plugin',
        url: 'http://exampleplugindocsurl.com',
      }),
    }
  })
}
