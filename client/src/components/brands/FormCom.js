import React,{useState} from 'react'
import { Form, Button } from 'react-bootstrap'
import * as api from "../../api/index.js";
import { toast } from 'react-toastify';
import OriginSelect from '../ui/OriginSelect';

function FormCom( {handlePageChange} ) {

  
  const [formData, setFormData] = useState({
    name: '',
    origin: '',
  });
  const [formErrors, setFormErrors] = useState({});

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { isValid, errors } = validateForm();
    if (!isValid) {
      setFormErrors(errors);
      return;
    }
    try {
      const response = await api.markaEkle(formData);
      toast.success(response.data.message, {
        position: toast.POSITION.TOP_CENTER,
        autoClose: 2000,
      });
      handlePageChange("markalar");
    } catch (error) {
      console.log(error);
      toast.error(error.response.data.message, {
        position: toast.POSITION.TOP_CENTER,
        autoClose: 2000,
      });
    }
  };

  const validateForm = () => {
    const errors = {};
    let isValid = true;
    if (!formData.name) {
      isValid = false;
      errors.name = 'Marka adı boş bırakılamaz';
    }
    return { isValid, errors };
  };

  return (
    <div>
      <Form onSubmit={handleSubmit} >
        <Form.Group className="mb-3" controlId="exampleForm.ControlInput1">
          <Form.Label>Marka Adı</Form.Label>
          <Form.Control 
          type="text" 
          placeholder="" 
          name="name"
          onChange={handleChange}
          />
          {formErrors.name && (
            <p style={{ color: "red" }}>{formErrors.name}</p>
          )}
        </Form.Group>
        <Form.Group className="mb-3">
          <Form.Label>Menşei</Form.Label>
          <OriginSelect value={formData.origin} onChange={(origin) => setFormData({ ...formData, origin })} />
          <Form.Text muted>Markanın üretim ülkesi. Trendyol'a gönderirken bu markadaki ürünlerde otomatik seçilir.</Form.Text>
        </Form.Group>
        <div className="d-grid gap-2">
          <Button type='submit' variant="primary" size="lg">
            Kaydet
          </Button>
        </div>
      </Form>
    </div>
  )
}

export default FormCom