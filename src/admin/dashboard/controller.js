export const dashboardController = {
  handler(request, h) {
    return h.view('dashboard/index', {
      pageTitle: 'Dashboard',
      cards: [
        {
          href: '/create-form',
          title: 'Create form',
          description:
            'Review the questions, add a local constraints question and create a link to share the form.'
        },
        {
          href: '/manage-access',
          title: 'Manage Access',
          description:
            'Add team members and manage their access to the form and site submissions.'
        }
      ]
    })
  }
}
