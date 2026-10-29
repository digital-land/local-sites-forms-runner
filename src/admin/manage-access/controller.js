export const adminAccessController = {
  handler(request, h) {
    return h.view('manage-access/index', {
      pageTitle: 'Manage Access'
    })
  }
}
