class VendingMachine:
    def __init__(self):
        self.products = {
            "A1": {"name": "Water", "price": 25, "stock": 5},
            "A2": {"name": "Soda", "price": 40, "stock": 4},
            "A3": {"name": "Chips", "price": 35, "stock": 3},
            "A4": {"name": "Chocolate", "price": 50, "stock": 6},
            "A5": {"name": "Coffee", "price": 60, "stock": 2},
        }
        self.balance = 0
        self.admin_password = "admin123"
        self.sales = []

    def show_menu(self):
        print("\n===== VENDING MACHINE =====")
        print("Available items:")
        for code, item in self.products.items():
            print(f"{code} - {item['name']} | Price: {item['price']} | Stock: {item['stock']}")
        print(f"Current balance: {self.balance}")

    def insert_money(self):
        while True:
            try:
                amount = int(input("Enter coin/bill value (e.g. 10, 20, 50, 100) or 0 to finish: "))
            except ValueError:
                print("Please enter a valid number.")
                continue

            if amount == 0:
                break
            if amount <= 0:
                print("Amount must be positive.")
                continue

            self.balance += amount
            print(f"Inserted: {amount}. Current balance: {self.balance}")

    def refund(self):
        if self.balance > 0:
            print(f"Refunded {self.balance}.")
            self.balance = 0
        else:
            print("No balance to refund.")

    def purchase(self, code):
        if code not in self.products:
            print("Invalid product code.")
            return

        item = self.products[code]
        if item["stock"] <= 0:
            print(f"{item['name']} is out of stock.")
            return

        if self.balance < item["price"]:
            print(f"Insufficient balance. Need {item['price'] - self.balance} more.")
            return

        self.balance -= item["price"]
        item["stock"] -= 1
        self.sales.append((item["name"], item["price"]))
        print(f"Enjoy your {item['name']}!")
        if self.balance > 0:
            print(f"Change returned: {self.balance}")
            self.balance = 0

    def admin_login(self):
        password = input("Enter admin password: ")
        if password != self.admin_password:
            print("Incorrect password.")
            return False
        return True

    def admin_menu(self):
        if not self.admin_login():
            return

        while True:
            print("\n===== ADMIN MENU =====")
            print("1. Restock item")
            print("2. Change item price")
            print("3. View sales")
            print("4. Exit admin menu")
            choice = input("Choose an option: ")

            if choice == "1":
                code = input("Enter product code: ").upper()
                if code not in self.products:
                    print("Invalid code.")
                    continue
                try:
                    qty = int(input("Enter quantity to add: "))
                except ValueError:
                    print("Invalid quantity.")
                    continue
                self.products[code]["stock"] += qty
                print(f"Restocked {qty} units of {self.products[code]['name']}.")

            elif choice == "2":
                code = input("Enter product code: ").upper()
                if code not in self.products:
                    print("Invalid code.")
                    continue
                try:
                    new_price = int(input("Enter new price: "))
                except ValueError:
                    print("Invalid price.")
                    continue
                self.products[code]["price"] = new_price
                print(f"Updated price for {self.products[code]['name']} to {new_price}.")

            elif choice == "3":
                if not self.sales:
                    print("No sales yet.")
                else:
                    for item_name, price in self.sales:
                        print(f"- {item_name}: {price}")

            elif choice == "4":
                break
            else:
                print("Invalid option.")

    def run(self):
        while True:
            self.show_menu()
            print("\nCommands:")
            print("1. Insert money")
            print("2. Select product")
            print("3. Refund")
            print("4. Admin menu")
            print("5. Exit")

            choice = input("Choose an option: ")

            if choice == "1":
                self.insert_money()
            elif choice == "2":
                code = input("Enter product code: ").upper()
                self.purchase(code)
            elif choice == "3":
                self.refund()
            elif choice == "4":
                self.admin_menu()
            elif choice == "5":
                print("Thank you for using the vending machine!")
                break
            else:
                print("Invalid option.")


if __name__ == "__main__":
    machine = VendingMachine()
    machine.run()
