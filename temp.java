import java.util.Scanner;

public class temp {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        System.out.print("What are you converting");
        System.out.print(" (F to C or C to F)? ");
        String choice = input.next();

        System.out.print("Enter the temperature: ");
        double temp = input.nextDouble();
        if (choice.equalsIgnoreCase("F")) {
            double celsius = (temp - 32) * 5 / 9;
            System.out.println("Temperature in Celsius: " + celsius);
        } else if (choice.equalsIgnoreCase("C")) {
            double fahrenheit = temp * 9 / 5 + 32;
            System.out.println("Temperature in Fahrenheit: " + fahrenheit);
        } else {
            System.out.println("Invalid input. Please enter 'F' or 'C'.");
            input.close();
        }
    }
}