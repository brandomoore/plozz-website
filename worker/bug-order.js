// No public route. The authenticated website Worker supplies only issue numbers.
export class BugOrder {
  constructor(state) {
    this.storage = state.storage;
  }

  async fetch(request) {
    const update = request.method === 'PUT' ? await request.json() : null;
    return this.storage.transaction(async txn => {
      const current = await txn.get('queue') ?? { revision: 0, order: [], seen: {} };
      if (!update) return Response.json(current);
      if (update.read) {
        const { number, at } = update.read;
        if (!current.seen[number] || current.seen[number] < at) {
          current.seen[number] = at;
          await txn.put('queue', current);
        }
        return Response.json({ at: current.seen[number] });
      }
      if (update.revision !== current.revision) return new Response(null, { status: 409 });
      const next = { ...current, revision: current.revision + 1, order: update.order };
      await txn.put('queue', next);
      return Response.json(next);
    });
  }
}

export default {
  fetch() { return new Response('Not found', { status: 404 }); },
};
