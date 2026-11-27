
        function calculateBMI() {
            const weight = parseFloat(document.getElementById('weightInput').value);
            const height = parseFloat(document.getElementById('heightInput').value);

            if (isNaN(weight) || isNaN(height) || weight <= 0 || height <= 0) {
                alert("Please enter valid weight and height values.");
                document.getElementById('resultBox').classList.add('d-none');
                return;
            }
            const heightInMeters = height / 100;

            const bmi = weight / (heightInMeters * heightInMeters);

            const bmiResultElement = document.getElementById('bmiResult');
            const bmiCategoryElement = document.getElementById('bmiCategory');
            const resultBox = document.getElementById('resultBox');

            resultBox.classList.remove('alert-info', 'alert-success', 'alert-warning', 'alert-danger');
            let category;
            if (bmi < 18.5) {
                category = "Underweight ⚠️";
                resultBox.classList.add('alert-info')
            } else if (bmi >= 18.5 && bmi < 24.9) {
                category = "Normal weight ✅";
                resultBox.classList.add('alert-success')
            } else if (bmi >= 25 && bmi < 29.9) {
                category = "Overweight ❗";
                resultBox.classList.add('alert-warning')
            } else {
                category = "Obesity ⛔";
                resultBox.classList.add('alert-danger')
            }

            bmiResultElement.textContent = bmi.toFixed(2);
            bmiCategoryElement.textContent = category;

            resultBox.classList.remove('d-none');
        }

        document.querySelector('form').addEventListener('reset', function () {
            document.getElementById('resultBox').classList.add('d-none');
        });
