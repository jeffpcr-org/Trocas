import { fireEvent, render, screen } from '@testing-library/react-native';
import { NoticeForm } from './NoticeForm';

async function setup(props: Partial<React.ComponentProps<typeof NoticeForm>> = {}) {
  const onSubmit = jest.fn();
  await render(
    <NoticeForm
      submitLabel="Publicar aviso"
      pending={false}
      error={null}
      onSubmit={onSubmit}
      {...props}
    />,
  );
  return { onSubmit };
}

describe('NoticeForm', () => {
  it('does not send an empty notice, and says what to fix', async () => {
    const { onSubmit } = await setup();

    await fireEvent.press(screen.getByText('Publicar aviso'));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('O título precisa ter entre 3 e 100 caracteres.')).toBeTruthy();
    expect(screen.getByText('A mensagem precisa ter entre 3 e 2000 caracteres.')).toBeTruthy();
  });

  it('does not accept a title that is only spaces', async () => {
    const { onSubmit } = await setup();

    await fireEvent.changeText(screen.getByLabelText('Título'), '      ');
    await fireEvent.changeText(screen.getByLabelText('Mensagem'), 'Uma mensagem válida');
    await fireEvent.press(screen.getByText('Publicar aviso'));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('sends the trimmed text', async () => {
    const { onSubmit } = await setup();

    await fireEvent.changeText(screen.getByLabelText('Título'), '  Obra no hall  ');
    await fireEvent.changeText(screen.getByLabelText('Mensagem'), '  De segunda a sexta.  ');
    await fireEvent.press(screen.getByText('Publicar aviso'));

    expect(onSubmit).toHaveBeenCalledWith({ title: 'Obra no hall', body: 'De segunda a sexta.' });
  });

  it('starts from the existing text when editing', async () => {
    await setup({ initialTitle: 'Reunião na terça', initialBody: 'Às 19h no salão.' });

    expect(screen.getByDisplayValue('Reunião na terça')).toBeTruthy();
    expect(screen.getByDisplayValue('Às 19h no salão.')).toBeTruthy();
  });

  it('has no way out unless it was given one', async () => {
    await setup();

    expect(screen.queryByText('Cancelar')).toBeNull();
  });

  it('calls the way out when it was given one', async () => {
    const onCancel = jest.fn();
    await setup({ onCancel });

    await fireEvent.press(screen.getByText('Cancelar'));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
