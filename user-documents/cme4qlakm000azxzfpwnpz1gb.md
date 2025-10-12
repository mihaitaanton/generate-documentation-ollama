**Application Overview**
=========================

### Architecture

The sample application is a Node.js-based project that exports various utility functions for testing purposes. The architecture consists of a single JavaScript file, `sample.js`, which defines the following modules:

*   **Math Utilities**: Provides mathematical constants and functions.
*   **String Manipulation**: Offers string formatting and concatenation capabilities.

### Key Modules

The application includes the following key modules:

#### Math Utilities

*   `VERSION`: The current library version (1.0.0).
*   `PI`: The mathematical constant π.

#### String Manipulation

*   `greet(name, options)`: Returns a friendly greeting with optional behavior controls.
*   `fibonacci(n)`: Computes the n-th Fibonacci number iteratively.
*   `delay(ms)`: Await a specified number of milliseconds.

### Data Flow

The application does not have any complex data flow or dependencies. The functions are designed to be standalone and can be used independently.

### Running Locally

To run the application locally, follow these steps:

1.  Clone the repository or create a new Node.js project.
2.  Install the required dependencies using npm or yarn.
3.  Run `node sample.js` in your terminal to execute the functions.

Note: This overview is based on the provided code and does not include any external dependencies or configurations.