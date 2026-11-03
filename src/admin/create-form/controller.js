export const createFormController = {
  handler(request, h) {
    return h.view('create-form/index', {
      pageTitle: 'Create Form'
    })
  }
}
