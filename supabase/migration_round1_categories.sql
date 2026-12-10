-- Grand Tech AI — Round 1 Categories Extension (First Year & Second Year)
-- Idempotent & Additive. Preserves all existing Round 1 & Round 2 data.
-- Run in Supabase Dashboard -> SQL Editor.

-- 1. Add `quiz_category` to teams so each crew's locked category is persisted
alter table public.teams
  add column if not exists quiz_category text
  check (quiz_category in ('first_year', 'second_year'));

-- 2. Add `category` column to quiz_questions, quiz_attempts, and quiz_answers
alter table public.quiz_questions
  add column if not exists category text not null default 'first_year'
  check (category in ('first_year', 'second_year'));

alter table public.quiz_attempts
  add column if not exists category text not null default 'first_year'
  check (category in ('first_year', 'second_year'));

alter table public.quiz_answers
  add column if not exists category text not null default 'first_year'
  check (category in ('first_year', 'second_year'));

-- 3. Helpful category indexes for fast filtered leaderboards & question fetches
create index if not exists idx_quiz_questions_category on public.quiz_questions (category, order_index);
create index if not exists idx_quiz_attempts_category on public.quiz_attempts (category, score desc);
create index if not exists idx_quiz_answers_category on public.quiz_answers (category, attempt_id);

-- 4. Independent lock/unlock rows per Round 1 category inside round_settings
insert into public.round_settings (id, title, description, duration_minutes, total_questions)
values
  ('round1_cat_first_year', 'Round 1 First Year Status', 'unlocked', 60, 30),
  ('round1_cat_second_year', 'Round 1 Second Year Status', 'unlocked', 60, 30)
on conflict (id) do nothing;

-- 5. Seed 30 Second Year quiz questions if second_year bank is empty
do $$
begin
  if not exists (select 1 from public.quiz_questions where category = 'second_year' limit 1) then
    insert into public.quiz_questions (category, order_index, question, option_a, option_b, option_c, option_d, correct_option, points)
    values
      ('second_year', 1, 'What is the worst-case time complexity of inserting an element into a Binary Heap of size n?', 'O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'B', 100),
      ('second_year', 2, 'Which CPU scheduling algorithm can suffer from the Convoy Effect?', 'Round Robin', 'Shortest Remaining Time First', 'First-Come, First-Served (FCFS)', 'Multilevel Feedback Queue', 'C', 100),
      ('second_year', 3, 'In a relational database, Third Normal Form (3NF) eliminates which type of dependency?', 'Partial dependency', 'Transitive dependency', 'Multivalued dependency', 'Join dependency', 'B', 100),
      ('second_year', 4, 'Which OSI layer is responsible for end-to-end reliable delivery and flow control (e.g., TCP)?', 'Network Layer', 'Data Link Layer', 'Transport Layer', 'Session Layer', 'C', 100),
      ('second_year', 5, 'Which algorithm finds the Shortest Path from a single source in a weighted graph with non-negative edges?', 'Prim''s Algorithm', 'Kruskal''s Algorithm', 'Dijkstra''s Algorithm', 'Floyd-Warshall only', 'C', 100),
      ('second_year', 6, 'In Operating Systems, which condition is NOT one of the four Coffman conditions required for Deadlock?', 'Mutual Exclusion', 'Hold and Wait', 'Preemption', 'Circular Wait', 'C', 100),
      ('second_year', 7, 'What is the average space complexity of an Adjacency List representation for a graph with V vertices and E edges?', 'O(V^2)', 'O(V + E)', 'O(E log V)', 'O(V * E)', 'B', 100),
      ('second_year', 8, 'In SQL, which isolation level prevents Dirty Reads and Non-Repeatable Reads but may still allow Phantom Reads (by SQL standard)?', 'Read Uncommitted', 'Read Committed', 'Repeatable Read', 'Serializable', 'C', 100),
      ('second_year', 9, 'What data structure is used to implement a Trie (Prefix Tree) efficiently for string autocomplete?', 'Adjacency Matrix', 'Tree with character-indexed child pointers', 'Circular Queue', 'Min-Heap', 'B', 100),
      ('second_year', 10, 'In React, why should list items have a stable unique "key" prop rather than an array index when items reorder?', 'To reduce bundle size', 'To help React''s reconciliation preserve component state and DOM identity', 'To enable CSS animations', 'To bypass StrictMode checks', 'B', 100),
      ('second_year', 11, 'Which memory allocation anomaly occurs in FIFO page replacement when giving more frames causes MORE page faults?', 'Thrashing', 'Belady''s Anomaly', 'Internal Fragmentation', 'Starvation', 'B', 100),
      ('second_year', 12, 'In Java, which keyword prevents a method from being overridden by subclasses?', 'static', 'abstract', 'final', 'volatile', 'C', 100),
      ('second_year', 13, 'Which TCP mechanism prevents a fast sender from overwhelming a slow receiver''s buffer?', 'Congestion Window only', 'Sliding Window Flow Control', 'ARP Resolution', 'Subnet Masking', 'B', 100),
      ('second_year', 14, 'What is the amortized time complexity of searching or inserting in a balanced AVL Tree of n nodes?', 'O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'B', 100),
      ('second_year', 15, 'In Machine Learning, which activation function outputs values strictly between 0 and 1 and is commonly used for binary classification probabilities?', 'ReLU', 'Tanh', 'Sigmoid', 'Linear', 'C', 100),
      ('second_year', 16, 'What does CAP Theorem state a distributed data store can guarantee simultaneously during a network partition?', 'Consistency and Availability together', 'Either Consistency OR Availability (alongside Partition Tolerance)', 'All three: Consistency, Availability, and Partition Tolerance', 'Only Latency and Durability', 'B', 100),
      ('second_year', 17, 'Which design pattern ensures a class has only one instance and provides a global point of access to it?', 'Factory Pattern', 'Observer Pattern', 'Singleton Pattern', 'Decorator Pattern', 'C', 100),
      ('second_year', 18, 'In TypeScript, what is the difference between "unknown" and "any"?', 'They behave identically at compile time', '"unknown" requires type narrowing before operations, whereas "any" disables type checking', '"unknown" only accepts objects', '"any" is deprecated in TypeScript 5', 'B', 100),
      ('second_year', 19, 'In Convolutional Neural Networks (CNNs), what is the primary purpose of a Pooling layer (e.g., Max Pooling)?', 'Increase parameter count', 'Downsample spatial dimensions and improve translation invariance', 'Replace backpropagation', 'Encode text tokens', 'B', 100),
      ('second_year', 20, 'Which PostgreSQL index type is used by default for equality and range queries on scalar columns?', 'GIN Index', 'Hash Index', 'B-Tree Index', 'BRIN Index', 'C', 100),
      ('second_year', 21, 'What HTTP status code means the client must authenticate (missing or invalid credentials)?', '401 Unauthorized', '403 Forbidden', '404 Not Found', '409 Conflict', 'A', 100),
      ('second_year', 22, 'In Dynamic Programming, how does Memoization differ from Tabulation?', 'Memoization is bottom-up; Tabulation is top-down', 'Memoization is top-down recursion with caching; Tabulation is iterative bottom-up', 'Tabulation cannot solve Fibonacci', 'Memoization uses O(1) space always', 'B', 100),
      ('second_year', 23, 'Which Kubernetes / container orchestration concept guarantees a specific number of pod replicas remain running?', 'ConfigMap', 'ReplicaSet / Deployment', 'Ingress', 'Secret', 'B', 100),
      ('second_year', 24, 'In Transformer models, why are Positional Encodings added to input token embeddings?', 'To compress model weights', 'Because self-attention is permutation-invariant and lacks inherent token order', 'To prevent gradient clipping', 'To normalize pixel values', 'B', 100),
      ('second_year', 25, 'Which Git command reapplies commits from the current branch cleanly on top of another base branch tip?', 'git reset --soft', 'git rebase', 'git stash pop', 'git fetch', 'B', 100),
      ('second_year', 26, 'In JavaScript Event Loop execution, which queue has higher priority after the current call stack clears?', 'Macrotask (setTimeout) queue', 'Microtask (Promise.then) queue', 'Render paint queue', 'WebWorker I/O queue', 'B', 100),
      ('second_year', 27, 'What metric evaluates binary classification performance when classes are imbalanced by combining Precision and Recall?', 'Mean Squared Error', 'F1 Score', 'R-Squared', 'Perplexity', 'B', 100),
      ('second_year', 28, 'Which synchronization primitive allows up to N threads concurrent access to a shared resource pool?', 'Binary Mutex', 'Counting Semaphore', 'Spinlock', 'Condition Variable', 'B', 100),
      ('second_year', 29, 'In RESTful API design, what does an idempotent endpoint guarantee?', 'Requests are encrypted end-to-end', 'Multiple identical requests produce the same server state as a single request', 'Responses are cached forever by CDN', 'Only GET requests work', 'B', 100),
      ('second_year', 30, 'What is the time complexity of building a Binary Heap bottom-up from an unsorted array of n elements (Heapify)?', 'O(n log n)', 'O(n)', 'O(log n)', 'O(n^2)', 'B', 100);
  end if;
end $$;
