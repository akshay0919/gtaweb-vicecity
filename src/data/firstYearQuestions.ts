export interface StaticQuizQuestion {
  id: number;
  question: string;
  options: [string, string, string, string];
  correctAnswer: 0 | 1 | 2 | 3; // 0-based index into options
}

export const firstYearQuestions: StaticQuizQuestion[] = [
  {
    id: 1,
    question: 'Which data structure operates strictly on a Last-In, First-Out (LIFO) principle?',
    options: ['Queue', 'Stack', 'Linked List', 'Binary Heap'],
    correctAnswer: 1,
  },
  {
    id: 2,
    question: 'What is the worst-case time complexity of Binary Search on a sorted array of n elements?',
    options: ['O(n)', 'O(n log n)', 'O(log n)', 'O(1)'],
    correctAnswer: 2,
  },
  {
    id: 3,
    question: 'In HTTP, which status code indicates that a new resource has been successfully created?',
    options: ['200 OK', '201 Created', '204 No Content', '301 Moved Permanently'],
    correctAnswer: 1,
  },
  {
    id: 4,
    question: 'Which SQL clause is used to filter grouped rows after an aggregate function like COUNT()?',
    options: ['WHERE', 'ORDER BY', 'HAVING', 'DISTINCT'],
    correctAnswer: 2,
  },
  {
    id: 5,
    question: 'In Python, what is the output of: len({1, 2, 2, 3, 3, 3})?',
    options: ['6', '4', '3', 'Error'],
    correctAnswer: 2,
  },
  {
    id: 6,
    question: 'What does "LLM" stand for in modern Generative AI?',
    options: [
      'Linear Logic Machine',
      'Large Language Model',
      'Layered Learning Matrix',
      'Local Latent Memory',
    ],
    correctAnswer: 1,
  },
  {
    id: 7,
    question: 'Which protocol translates human-readable domain names into IP addresses?',
    options: ['DHCP', 'FTP', 'DNS', 'SMTP'],
    correctAnswer: 2,
  },
  {
    id: 8,
    question: 'In Git, which command creates a new branch and immediately switches to it?',
    options: [
      'git checkout -b feature',
      'git branch -d feature',
      'git merge feature',
      'git clone feature',
    ],
    correctAnswer: 0,
  },
  {
    id: 9,
    question: 'What is the decimal value of the 8-bit binary number 00101010?',
    options: ['38', '42', '44', '52'],
    correctAnswer: 1,
  },
  {
    id: 10,
    question: 'Which neural network architecture introduced the Self-Attention mechanism in 2017?',
    options: ['CNN', 'LSTM', 'Transformer', 'GAN'],
    correctAnswer: 2,
  },
  {
    id: 11,
    question: 'In JavaScript, what does typeof null evaluate to?',
    options: ['"null"', '"undefined"', '"object"', '"number"'],
    correctAnswer: 2,
  },
  {
    id: 12,
    question: 'Which sorting algorithm has an average-case time complexity of O(n log n) and uses divide-and-conquer?',
    options: ['Bubble Sort', 'Insertion Sort', 'Merge Sort', 'Selection Sort'],
    correctAnswer: 2,
  },
  {
    id: 13,
    question: 'What does ACID stand for in relational database transactions?',
    options: [
      'Atomicity, Consistency, Isolation, Durability',
      'Access, Control, Integrity, Data',
      'Async, Cache, Index, Distribution',
      'Auth, Commit, Insert, Delete',
    ],
    correctAnswer: 0,
  },
  {
    id: 14,
    question: 'In React, which hook is primarily used to synchronize a component with an external subscription or timer?',
    options: ['useMemo', 'useEffect', 'useRef', 'useReducer'],
    correctAnswer: 1,
  },
  {
    id: 15,
    question: 'Which AI technique connects an LLM to an external vector database to ground answers in factual documents?',
    options: [
      'Dropout',
      'Retrieval-Augmented Generation (RAG)',
      'Backpropagation',
      'Batch Normalization',
    ],
    correctAnswer: 1,
  },
  {
    id: 16,
    question: 'How many bits are in an IPv4 address?',
    options: ['16 bits', '32 bits', '64 bits', '128 bits'],
    correctAnswer: 1,
  },
  {
    id: 17,
    question: 'In C programming, which operator returns the memory address of a variable?',
    options: ['*', '->', '&', '%'],
    correctAnswer: 2,
  },
  {
    id: 18,
    question: 'Which graph traversal algorithm uses a Queue to explore neighbors level by level?',
    options: [
      'Depth-First Search (DFS)',
      'Breadth-First Search (BFS)',
      'Topological Sort',
      "Kruskal's Algorithm",
    ],
    correctAnswer: 1,
  },
  {
    id: 19,
    question: 'What is "Prompt Injection" in AI security?',
    options: [
      'Speeding up GPU inference with quantization',
      'Crafting adversarial inputs that override system instructions',
      'Compressing token embeddings for storage',
      'Fine-tuning a model on synthetic data',
    ],
    correctAnswer: 1,
  },
  {
    id: 20,
    question: 'Which CSS layout module is specifically designed for two-dimensional rows and columns?',
    options: ['Flexbox', 'CSS Grid', 'Float', 'Position Sticky'],
    correctAnswer: 1,
  },
  {
    id: 21,
    question: 'What is the output of console.log(2 + "2" - 1) in JavaScript?',
    options: ['"221"', '21', '3', 'NaN'],
    correctAnswer: 1,
  },
  {
    id: 22,
    question: 'Which port number does HTTPS use by default?',
    options: ['22', '80', '443', '8080'],
    correctAnswer: 2,
  },
  {
    id: 23,
    question: 'In Object-Oriented Programming, bundling data with methods and restricting direct access is called:',
    options: ['Polymorphism', 'Inheritance', 'Encapsulation', 'Recursion'],
    correctAnswer: 2,
  },
  {
    id: 24,
    question: 'In supervised machine learning, what problem occurs when a model memorizes training noise and fails on new data?',
    options: ['Underfitting', 'Overfitting', 'Tokenization', 'Gradient Clipping'],
    correctAnswer: 1,
  },
  {
    id: 25,
    question: 'Which Linux command displays currently running processes in real time?',
    options: ['chmod', 'grep', 'top', 'mkdir'],
    correctAnswer: 2,
  },
  {
    id: 26,
    question: 'What is the average-case lookup time complexity of a well-distributed Hash Table?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n^2)'],
    correctAnswer: 0,
  },
  {
    id: 27,
    question: 'Which HTTP method is idempotent and typically used to replace an entire existing resource?',
    options: ['POST', 'PUT', 'CONNECT', 'TRACE'],
    correctAnswer: 1,
  },
  {
    id: 28,
    question: 'What does a JWT (JSON Web Token) consist of?',
    options: [
      'Header, Payload, Signature',
      'Username, Salt, Hash',
      'Public Key, Private Key, Nonce',
      'Method, Path, Body',
    ],
    correctAnswer: 0,
  },
  {
    id: 29,
    question: 'In AI temperature sampling, setting temperature close to 0 makes model outputs:',
    options: [
      'More random and chaotic',
      'More deterministic and focused',
      'Twice as long',
      'Encrypted',
    ],
    correctAnswer: 1,
  },
  {
    id: 30,
    question: 'Which SQL keyword prevents duplicate rows from appearing in a SELECT result set?',
    options: ['UNIQUE', 'GROUP', 'DISTINCT', 'LIMIT'],
    correctAnswer: 2,
  },
];
