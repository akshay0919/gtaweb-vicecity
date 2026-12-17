export interface StaticQuizQuestion {
  id: number;
  question: string;
  options: [string, string, string, string];
  correctAnswer: 0 | 1 | 2 | 3;
}

export const FIRST_YEAR_QUESTIONS: StaticQuizQuestion[] = [
  {
    id: 1,
    question: 'What does AI stand for?',
    options: [
      'Automated Internet',
      'Artificial Intelligence',
      'Advanced Input',
      'Applied Interface',
    ],
    correctAnswer: 1,
  },
  {
    id: 2,
    question: 'Which of these is a valid Python variable name?',
    options: ['2value', 'my-value', 'my_value', 'class'],
    correctAnswer: 2,
  },
  {
    id: 3,
    question: 'What is the output of print(2 + 3 * 4) in Python?',
    options: ['20', '14', '24', 'Error'],
    correctAnswer: 1,
  },
  {
    id: 4,
    question:
      'Which branch of AI lets computers learn patterns from data without being explicitly programmed for every rule?',
    options: ['Machine Learning', 'Word processing', 'Networking', 'Compiling'],
    correctAnswer: 0,
  },
  {
    id: 5,
    question: 'Which operator checks equality in Python?',
    options: ['=', '==', '!=', '<='],
    correctAnswer: 1,
  },
  {
    id: 6,
    question: 'In generative AI, what is a prompt?',
    options: [
      'A type of GPU',
      'The input instruction given to an AI model',
      'A Python syntax error',
      'A database table',
    ],
    correctAnswer: 1,
  },
  {
    id: 7,
    question: 'How many times does this loop run: for i in range(3)?',
    options: ['2', '3', '4', 'Infinite'],
    correctAnswer: 1,
  },
  {
    id: 8,
    question: 'Which Python data type stores an ordered, changeable sequence of items?',
    options: ['Integer', 'Boolean', 'List', 'Float'],
    correctAnswer: 2,
  },
  {
    id: 9,
    question: 'Which of the following is a large language model (LLM)?',
    options: ['MySQL', 'GPT', 'Notepad', 'Wi-Fi'],
    correctAnswer: 1,
  },
  {
    id: 10,
    question: 'Which value represents the Boolean false in Python?',
    options: ['"False"', '0.5', 'False', '"no"'],
    correctAnswer: 2,
  },
  {
    id: 11,
    question: 'What is the result of 10 % 3 in Python?',
    options: ['0', '1', '3', '3.33'],
    correctAnswer: 1,
  },
  {
    id: 12,
    question: 'Which function is used to display output in Python?',
    options: ['scanf()', 'echo()', 'print()', 'show()'],
    correctAnswer: 2,
  },
  {
    id: 13,
    question: 'What is the data used to teach a machine learning model called?',
    options: ['Training data', 'Output data', 'Source code', 'Hardware'],
    correctAnswer: 0,
  },
  {
    id: 14,
    question: 'What is the index of the first element in a Python list?',
    options: ['0', '1', '-1', 'Depends on list size'],
    correctAnswer: 0,
  },
  {
    id: 15,
    question: 'Which Python function reads input typed by the user?',
    options: ['scan()', 'print()', 'read()', 'input()'],
    correctAnswer: 3,
  },
  {
    id: 16,
    question: 'Which of these is an example of computer vision?',
    options: [
      'Face recognition in photos',
      'Sorting a list',
      'Printing a page',
      'Sending an email',
    ],
    correctAnswer: 0,
  },
  {
    id: 17,
    question: 'Which of the following is a common real-world application of AI?',
    options: [
      'Typing on a keyboard',
      'Charging a phone',
      'Spam email filtering',
      'Printing a page',
    ],
    correctAnswer: 2,
  },
  {
    id: 18,
    question: 'Which keyword is used to define a function in Python?',
    options: ['function', 'def', 'fun', 'define'],
    correctAnswer: 1,
  },
  {
    id: 19,
    question: 'What is the output of the Python expression 7 > 4?',
    options: ['True', 'False', '7', 'Error'],
    correctAnswer: 0,
  },
  {
    id: 20,
    question: 'Which Python statement repeats a block of code as long as a condition is True?',
    options: ['if', 'def', 'while', 'import'],
    correctAnswer: 2,
  },
  {
    id: 21,
    question: 'What is the output of print(type(3.5)) in Python?',
    options: ["<class 'int'>", "<class 'float'>", "<class 'str'>", "<class 'double'>"],
    correctAnswer: 1,
  },
  {
    id: 22,
    question:
      'Which AI field focuses on computers understanding and generating human language?',
    options: [
      'Computer Vision',
      'Natural Language Processing',
      'Cryptography',
      'Data Compression',
    ],
    correctAnswer: 1,
  },
  {
    id: 23,
    question: 'A Python program shows a SyntaxError. What does this mean?',
    options: [
      "The code breaks Python's grammar rules",
      'The computer has no memory',
      'Python is not installed',
      'The loop is infinite',
    ],
    correctAnswer: 0,
  },
  {
    id: 24,
    question: 'Which file extension is commonly used for Python source files?',
    options: ['.pt', '.py', '.p', '.python'],
    correctAnswer: 1,
  },
  {
    id: 25,
    question: 'What is the output of 3 ** 2 in Python?',
    options: ['6', '8', '9', '5'],
    correctAnswer: 2,
  },
  {
    id: 26,
    question: 'Which of these best describes a chatbot?',
    options: [
      'A program that simulates conversation with users',
      'A type of keyboard',
      'A memory chip',
      'A file compressor',
    ],
    correctAnswer: 0,
  },
  {
    id: 27,
    question: 'Which operator means logical AND in Python?',
    options: ['&&', '&', 'and', 'AND='],
    correctAnswer: 2,
  },
  {
    id: 28,
    question: 'How do you write a single-line comment in Python?',
    options: ['// comment', '<!-- comment -->', '# comment', '** comment **'],
    correctAnswer: 2,
  },
  {
    id: 29,
    question: 'Which Python library is widely used for fast numerical arrays in AI and data science?',
    options: ['NumPy', 'Flask', 'Requests', 'Turtle'],
    correctAnswer: 0,
  },
  {
    id: 30,
    question: "What is the output of print('AI' * 2) in Python?",
    options: ['AI2', 'AI AI', 'AIAI', 'Error'],
    correctAnswer: 2,
  },
];
