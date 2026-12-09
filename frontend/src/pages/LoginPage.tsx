import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoginSchema, type LoginType } from '@/types/Auth';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/errors';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, IS_DEMO_MODE } from '@/lib/demo';

export default function LoginPage() {
  const { login, isLoggingIn } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginType>({
    resolver: zodResolver(LoginSchema),
  });

  const onSubmit = (data: LoginType) => {
    login(data, {
      onSuccess: () => {
        toast.success('¡Bienvenido!', {
          description: 'Has iniciado sesión correctamente.',
        });
        navigate('/dashboard');
      },
      onError: (error) => {
        toast.error('Error de autenticación', {
          description: getApiErrorMessage(error, 'Ocurrió un error al intentar iniciar sesión.'),
        });
      }
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 dark:bg-gray-950">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold">Iniciar Sesión</CardTitle>
          <CardDescription>
            Ingresa tu correo y contraseña para acceder a tu cuenta
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            {IS_DEMO_MODE && (
              <div className="space-y-2 rounded-md border bg-muted/50 p-3 text-sm">
                <p className="font-medium">Cuentas de demo</p>
                <p className="text-muted-foreground">
                  Elige un rol para rellenar el formulario. Contraseña:{' '}
                  <code className="font-mono">{DEMO_PASSWORD}</code>. Los datos se restablecen
                  cada día, así que puedes probar todo.
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {DEMO_ACCOUNTS.map((account) => (
                    <Button
                      key={account.email}
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isLoggingIn}
                      title={account.email}
                      onClick={() => {
                        setValue('email', account.email, { shouldValidate: true });
                        setValue('password', DEMO_PASSWORD, { shouldValidate: true });
                      }}
                    >
                      {account.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Correo Electrónico</Label>
              <Input
                id="email"
                type="email"
                placeholder="nombre@ejemplo.com"
                {...register('email')}
                className={errors.email ? 'border-destructive' : ''}
                disabled={isLoggingIn}
              />
              {errors.email && (
                <p className="text-sm text-destructive">{errors.email.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Contraseña</Label>
              </div>
              <Input
                id="password"
                type="password"
                {...register('password')}
                className={errors.password ? 'border-destructive' : ''}
                disabled={isLoggingIn}
              />
              {errors.password && (
                <p className="text-sm text-destructive">{errors.password.message}</p>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4">
            <Button type="submit" className="w-full" disabled={isLoggingIn}>
              {isLoggingIn ? 'Entrando...' : 'Entrar'}
            </Button>
            {!IS_DEMO_MODE && (
              <div className="text-center text-sm">
                ¿No tienes una cuenta?{' '}
                <Link to="/register" className="font-medium text-primary hover:underline">
                  Regístrate aquí
                </Link>
              </div>
            )}
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
