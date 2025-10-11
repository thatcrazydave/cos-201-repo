import java.util.Scanner;
public class test {
  public static void main(String[] args){
    Scanner input = new Scanner(System.in);
    System.out.println("What are you converting:");
    System.out.println("(F or C)?");
    String temp = input.next();

    System.out.println("Enter the value of the temperature:");
    double value = input.nextDouble();
    if (temp.equals("F")){
      double celsius = (value - 32) * 5/9;
      System.out.println("Temperature in Celsius: "+celsius);
    } else if (temp.equals("C")){
      double fahrenheit = value * 9/5 + 32;
      System.out.println("Temperature in Fahrenheit: "+fahrenheit);
    } else {
      System.out.println("Invalid input. Please enter 'F' or 'C'.");
      input.close();
    }

  }
}
