export function publishedTickets(blocks) {
  return blocks.flatMap((block) => block.questions
    .filter((question) => question.route)
    .map((question) => ({
      number: question.number,
      title: question.shortTitle,
      route: question.route
    })))
}

export function ticketNeighbors(tickets, currentPath) {
  const path = currentPath.split(/[?#]/, 1)[0].replace(/\.html$/, '').replace(/\/$/, '')
  const index = tickets.findIndex((ticket) => ticket.route === path)
  if (index < 0) return null
  return {
    current: tickets[index],
    prev: tickets[index - 1] ?? null,
    next: tickets[index + 1] ?? null
  }
}
