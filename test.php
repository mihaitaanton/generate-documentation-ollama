<?php
/**
 * Test PHP File
 *
 * A simple PHP test file for demonstration purposes.
 */

echo "Hello from test.php!\n";

/**
 * Simple test function
 *
 * @param string $name The name to greet
 * @return string The greeting message
 */
function greet(string $name): string
{
    return "Hello, " . htmlspecialchars($name) . "!";
}

// Run a simple test
$result = greet("World");
echo $result . "\n";
