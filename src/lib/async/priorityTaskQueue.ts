interface QueueEntry<Result> {
  id: string;
  task: () => Promise<Result>;
  resolve: (result: Result | null) => void;
  reject: (reason: unknown) => void;
}

export interface PriorityTaskQueue<Result> {
  run: (id: string, task: () => Promise<Result>, isPriority?: boolean) => Promise<Result | null>;
  promote: (id: string) => void;
  clear: () => void;
}

export function createPriorityTaskQueue<Result>(concurrency: number): PriorityTaskQueue<Result> {
  if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error("Queue concurrency must be a positive integer.");
  let activeCount = 0;
  let pending: QueueEntry<Result>[] = [];
  function drain(): void {
    const ready = pending.splice(0, Math.max(0, concurrency - activeCount));
    activeCount += ready.length;
    ready.forEach(entry => {
      void Promise.resolve().then(entry.task).then(entry.resolve, entry.reject).finally(() => {
        activeCount -= 1;
        drain();
      });
    });
  }
  return {
    run: (id, task, isPriority = false) => {
      const promise = new Promise<Result | null>((resolve, reject) => {
        const entry = { id, task, resolve, reject };
        if (isPriority) pending.unshift(entry);
        else pending.push(entry);
      });
      drain();
      return promise;
    },
    promote: id => {
      const index = pending.findIndex(entry => entry.id === id);
      if (index > 0) pending.unshift(...pending.splice(index, 1));
    },
    clear: () => {
      const discarded = pending;
      pending = [];
      discarded.forEach(entry => entry.resolve(null));
    },
  };
}
